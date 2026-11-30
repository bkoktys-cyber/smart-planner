from sqlalchemy import select
from sqlalchemy.orm import Session

from app.domain.scheduling.dependency_graph import CycleError
from app.domain.scheduling.scheduler import PlanTask, build_schedule
from app.domain.scheduling.strategies import STRATEGIES
from app.models import ScheduledItem, ScheduleRun, User
from app.services.errors import BusinessRuleError, NotFoundError
from app.services.project_service import get_project
from app.services.task_service import list_links, list_tasks


def build_project_schedule(db: Session, user: User, project_id: int, strategy_name: str) -> ScheduleRun:
    """Строит план проекта алгоритмом из ядра и сохраняет его в БД."""
    project = get_project(db, user, project_id)
    tasks = list_tasks(db, user, project_id)
    if not tasks:
        raise BusinessRuleError("В проекте нет задач — нечего планировать")

    links = [(link.predecessor_id, link.successor_id) for link in list_links(db, user, project_id)]
    plan_tasks = [
        PlanTask(id=t.id, duration_hours=t.duration_hours, priority=t.priority, deadline=t.deadline)
        for t in tasks
    ]
    strategy = STRATEGIES[strategy_name]

    # Вызов алгоритмического ядра
    try:
        schedule = build_schedule(
            plan_tasks, links, project.start_date, user.work_hours_per_day, strategy
        )
    except CycleError as error:
        raise BusinessRuleError(str(error))

    # Предупреждения с названиями задач (ядро знает только номера)
    by_id = {t.id: t for t in tasks}
    warnings: list[str] = []
    for item in schedule.items:
        if item.is_late:
            task = by_id[item.task_id]
            warnings.append(
                f"«{task.title}» закончится {item.end_date:%d.%m.%Y}, "
                f"позже дедлайна {task.deadline:%d.%m.%Y}"
            )

    is_feasible = schedule.is_feasible
    if project.deadline and schedule.finish_date and schedule.finish_date > project.deadline:
        warnings.append(
            f"Проект закончится {schedule.finish_date:%d.%m.%Y}, "
            f"позже дедлайна проекта {project.deadline:%d.%m.%Y}"
        )
        is_feasible = False

    run = ScheduleRun(
        project_id=project.id,
        strategy=strategy.name,
        is_feasible=is_feasible,
        finish_date=schedule.finish_date,
        warnings=warnings,
        items=[
            ScheduledItem(
                task_id=item.task_id,
                start_date=item.start_date,
                end_date=item.end_date,
                slack_hours=item.slack_hours,
                is_critical=item.is_critical,
                is_late=item.is_late,
            )
            for item in schedule.items
        ],
    )
    db.add(run)
    db.commit()
    db.refresh(run)
    return run


def list_schedules(db: Session, user: User, project_id: int) -> list[ScheduleRun]:
    project = get_project(db, user, project_id)
    query = (
        select(ScheduleRun)
        .where(ScheduleRun.project_id == project.id)
        .order_by(ScheduleRun.created_at.desc())
    )
    return list(db.scalars(query))


def get_schedule(db: Session, user: User, schedule_id: int) -> ScheduleRun:
    run = db.get(ScheduleRun, schedule_id)
    if run is None:
        raise NotFoundError("План не найден")
    get_project(db, user, run.project_id)  # проверка, что план из проекта этого пользователя
    return run