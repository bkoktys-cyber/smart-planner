from dataclasses import dataclass

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.domain.scheduling.dependency_graph import CycleError
from app.domain.scheduling.scheduler import PlanTask, Schedule, build_schedule
from app.domain.scheduling.strategies import STRATEGIES
from app.models import Project, ScheduledItem, ScheduleRun, Task, User
from app.services.errors import BusinessRuleError, NotFoundError
from app.services.project_service import get_project
from app.services.task_service import list_links, list_tasks


@dataclass
class _Computed:
    """Результат расчёта плана (ещё не сохранённый в БД)."""

    schedule: Schedule
    warnings: list[str]
    is_feasible: bool


def _load(db: Session, user: User, project_id: int):
    """Загружает проект, его задачи и связи. Проверяет права доступа."""
    project = get_project(db, user, project_id)
    tasks = list_tasks(db, user, project_id)
    if not tasks:
        raise BusinessRuleError("В проекте нет задач — нечего планировать")
    links = [(link.predecessor_id, link.successor_id) for link in list_links(db, user, project_id)]
    return project, tasks, links


def _compute(
    project: Project,
    tasks: list[Task],
    links: list[tuple[int, int]],
    hours_per_day: int,
    strategy_name: str,
    extra_hours: dict[int, int] | None = None,
) -> _Computed:
    """Общий расчёт для построения плана, «что если» и сравнения стратегий.

    extra_hours — дополнительные часы к задачам (используется в «что если»).
    """
    extra_hours = extra_hours or {}
    plan_tasks = [
        PlanTask(
            id=t.id,
            duration_hours=t.duration_hours + extra_hours.get(t.id, 0),
            priority=t.priority,
            deadline=t.deadline,
        )
        for t in tasks
    ]
    try:
        schedule = build_schedule(
            plan_tasks, links, project.start_date, hours_per_day, STRATEGIES[strategy_name]
        )
    except CycleError as error:
        raise BusinessRuleError(str(error))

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

    return _Computed(schedule=schedule, warnings=warnings, is_feasible=is_feasible)


# ---------- Построение и просмотр планов ----------

def build_project_schedule(db: Session, user: User, project_id: int, strategy_name: str) -> ScheduleRun:
    """Строит план проекта и сохраняет его в БД."""
    project, tasks, links = _load(db, user, project_id)
    result = _compute(project, tasks, links, user.work_hours_per_day, strategy_name)

    run = ScheduleRun(
        project_id=project.id,
        strategy=strategy_name,
        is_feasible=result.is_feasible,
        finish_date=result.schedule.finish_date,
        warnings=result.warnings,
        items=[
            ScheduledItem(
                task_id=item.task_id,
                start_date=item.start_date,
                end_date=item.end_date,
                slack_hours=item.slack_hours,
                is_critical=item.is_critical,
                is_late=item.is_late,
            )
            for item in result.schedule.items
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
    get_project(db, user, run.project_id)
    return run


# ---------- «Что если» ----------

def what_if(
    db: Session, user: User, project_id: int, task_id: int, delay_hours: int, strategy_name: str
) -> dict:
    """Сравнивает обычный план и план, где задача task_id длится на delay_hours дольше.
    Ничего не сохраняет."""
    project, tasks, links = _load(db, user, project_id)
    titles = {t.id: t.title for t in tasks}
    if task_id not in titles:
        raise NotFoundError("Задача не найдена в этом проекте")

    hours = user.work_hours_per_day
    before = _compute(project, tasks, links, hours, strategy_name)
    after = _compute(project, tasks, links, hours, strategy_name, {task_id: delay_hours})

    before_items = {item.task_id: item for item in before.schedule.items}
    changes = []
    for item in after.schedule.items:
        old = before_items[item.task_id]
        shift = (item.end_date - old.end_date).days
        if shift != 0:
            changes.append({
                "task_id": item.task_id,
                "task_title": titles[item.task_id],
                "old_end_date": old.end_date,
                "new_end_date": item.end_date,
                "shift_days": shift,
                "is_late": item.is_late,
            })

    return {
        "task_id": task_id,
        "delay_hours": delay_hours,
        "strategy": strategy_name,
        "old_finish_date": before.schedule.finish_date,
        "new_finish_date": after.schedule.finish_date,
        "finish_shift_days": (after.schedule.finish_date - before.schedule.finish_date).days,
        "was_feasible": before.is_feasible,
        "is_feasible": after.is_feasible,
        "new_warnings": [w for w in after.warnings if w not in before.warnings],
        "changes": changes,
    }


# ---------- Сравнение стратегий ----------

def compare_strategies(db: Session, user: User, project_id: int) -> dict:
    """Строит план каждой стратегией (без сохранения) и выбирает лучшую."""
    project, tasks, links = _load(db, user, project_id)
    results = []
    for name in STRATEGIES:
        result = _compute(project, tasks, links, user.work_hours_per_day, name)
        results.append({
            "strategy": name,
            "is_feasible": result.is_feasible,
            "finish_date": result.schedule.finish_date,
            "late_tasks": sum(item.is_late for item in result.schedule.items),
            "warnings": result.warnings,
        })

    # Лучшая: сначала выполнимая, затем с меньшим числом опозданий, затем раньше финиш
    best = min(results, key=lambda r: (not r["is_feasible"], r["late_tasks"], r["finish_date"]))
    return {"results": results, "recommended": best["strategy"]}