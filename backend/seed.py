"""Демо-данные для показа и защиты.

Запуск из папки backend (с активированным .venv):
    python seed.py

Создаёт два демо-аккаунта и проекты с датами ОТ СЕГОДНЯ —
поэтому демо выглядит одинаково, в какой бы день его ни запустили.
Повторный запуск пересоздаёт демо-аккаунты с нуля. Другие аккаунты не трогает.
"""
from datetime import date, timedelta

from sqlalchemy import delete

from app.core.security import hash_password
from app.database import SessionLocal
from app.models import Project, Task, TaskLink, User
from app.services.schedule_service import build_project_schedule

ADMIN_EMAIL = "demo@uspeyu.by"
USER_EMAIL = "student@uspeyu.by"
PASSWORD = "demo1234"


def workday(n: int) -> date:
    """n-й рабочий день: 0 — сегодня (или ближайший понедельник, если сегодня выходной)."""
    day = date.today()
    while day.weekday() >= 5:  # 5 и 6 — суббота и воскресенье
        day += timedelta(days=1)
    for _ in range(n):
        day += timedelta(days=1)
        while day.weekday() >= 5:
            day += timedelta(days=1)
    return day


def make_user(db, email: str, name: str, role: str) -> User:
    # Удаляем старый демо-аккаунт обычным SQL DELETE:
    # проекты, задачи, связи и планы удалит сама база (ondelete="CASCADE")
    db.execute(delete(User).where(User.email == email))
    user = User(
        email=email,
        name=name,
        role=role,
        password_hash=hash_password(PASSWORD),
        work_hours_per_day=6,
    )
    db.add(user)
    db.flush()  # чтобы у user появился id
    return user


def make_project(db, user: User, title: str, description: str, deadline, tasks: list[dict], links: list[tuple]) -> Project:
    project = Project(
        user_id=user.id,
        title=title,
        description=description,
        start_date=date.today(),
        deadline=deadline,
    )
    db.add(project)
    db.flush()

    by_title = {}
    for t in tasks:
        task = Task(
            project_id=project.id,
            title=t["title"],
            duration_hours=t["hours"],
            priority=t.get("priority", 3),
            deadline=t.get("deadline"),
            status=t.get("status", "todo"),
        )
        db.add(task)
        by_title[t["title"]] = task
    db.flush()

    for before, after in links:
        db.add(TaskLink(predecessor_id=by_title[before].id, successor_id=by_title[after].id))
    db.flush()
    return project


def main() -> None:
    db = SessionLocal()
    try:
        admin = make_user(db, ADMIN_EMAIL, "Демо-админ", "admin")
        student = make_user(db, USER_EMAIL, "Студент", "user")

        # 1. «успею ✓». EDF успевает всё, Priority сначала берёт Frontend (приоритет 5),
        #    и Backend опаздывает к своему сроку — готовый пример для сравнения стратегий
        course = make_project(
            db, admin,
            "Курсовой проект",
            "Веб-приложение «успею»: планировщик с методом критического пути",
            workday(10),
            [
                {"title": "Сбор требований", "hours": 4, "status": "done"},
                {"title": "Проектирование БД", "hours": 6},
                {"title": "Backend", "hours": 10, "deadline": workday(2)},
                {"title": "Frontend", "hours": 8, "priority": 5},
                {"title": "Тестирование", "hours": 4},
                {"title": "Демо для защиты", "hours": 2, "priority": 4},
            ],
            [
                ("Сбор требований", "Проектирование БД"),
                ("Проектирование БД", "Backend"),
                ("Сбор требований", "Frontend"),
                ("Backend", "Тестирование"),
                ("Frontend", "Тестирование"),
                ("Тестирование", "Демо для защиты"),
            ],
        )

        # 2. «не успею»: 30 часов работы, а срок через 3 рабочих дня
        hackathon = make_project(
            db, admin,
            "Хакатон «Финтех»",
            "ИИ-агент для банковского приложения",
            workday(2),
            [
                {"title": "Идея и прототип", "hours": 6, "priority": 5},
                {"title": "Бэкенд агента", "hours": 12, "priority": 5},
                {"title": "Интерфейс", "hours": 8, "priority": 4},
                {"title": "Презентация", "hours": 4, "priority": 4, "deadline": workday(2)},
            ],
            [
                ("Идея и прототип", "Бэкенд агента"),
                ("Идея и прототип", "Интерфейс"),
                ("Бэкенд агента", "Презентация"),
                ("Интерфейс", "Презентация"),
            ],
        )

        # 3. «нет плана»: задачи есть, план ещё не строили
        make_project(
            db, admin,
            "Диплом: черновой план",
            "Пока только первые шаги",
            None,
            [
                {"title": "Выбрать тему", "hours": 2},
                {"title": "Обзор литературы", "hours": 12},
                {"title": "Согласовать с руководителем", "hours": 1},
            ],
            [
                ("Выбрать тему", "Обзор литературы"),
                ("Обзор литературы", "Согласовать с руководителем"),
            ],
        )

        # Проект обычного пользователя — для показа ролей и изоляции данных
        labs = make_project(
            db, student,
            "Лабораторные по базам данных",
            "",
            workday(5),
            [
                {"title": "Лабораторная 1", "hours": 3},
                {"title": "Лабораторная 2", "hours": 3},
                {"title": "Лабораторная 3", "hours": 4},
            ],
            [
                ("Лабораторная 1", "Лабораторная 2"),
                ("Лабораторная 2", "Лабораторная 3"),
            ],
        )

        db.commit()

        # Планы строит тот же сервис, что и сайт, — даты честно посчитаны алгоритмом
        for user, project in [(admin, course), (admin, hackathon), (student, labs)]:
            build_project_schedule(db, user, project.id, "edf")
    finally:
        db.close()

    print("Готово! Демо-аккаунты (пароль у обоих: demo1234):")
    print(f"  {ADMIN_EMAIL}     — админ, 3 проекта")
    print(f"  {USER_EMAIL}  — пользователь, 1 проект")


if __name__ == "__main__":
    main()