from dataclasses import dataclass
from datetime import date

from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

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
    """Загружает проект, его НЕвыполненные задачи и связи между ними. Проверяет права доступа."""
    project = get_project(db, user, project_id)
    all_tasks = list_tasks(db, user, project_id)
    if not all_tasks:
        raise BusinessRuleError("В проекте нет задач — нечего планировать")

    # Выполненные задачи в план не идут
    tasks = [t for t in all_tasks if t.status != "done"]
    if not tasks:
        raise BusinessRuleError("Все задачи выполнены — планировать нечего")

    # Связи оставляем только между невыполненными задачами:
    # готовый предшественник больше никого не держит
    active_ids = {t.id for t in tasks}
    links = [
        (link.predecessor_id, link.successor_id)
        for link in list_links(db, user, project_id)
        if link.predecessor_id in active_ids and link.successor_id in active_ids
    ]
    return project, tasks, links


def _plan_start(project: Project) -> date:
    """План начинается сегодня. Если проект ещё не стартовал — с даты его старта."""
    return max(project.start_date, date.today())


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
            plan_tasks, links, _plan_start(project), hours_per_day, STRATEGIES[strategy_name]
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
    # Жадная загрузка (аналог with('items.task') в Laravel):
    # план, его пункты и задачи пунктов — тремя SQL-запросами при любом числе задач.
    # Без неё каждый пункт догружал свою задачу отдельным запросом (проблема N+1).
    query = (
        select(ScheduleRun)
        .where(ScheduleRun.id == schedule_id)
        .options(selectinload(ScheduleRun.items).selectinload(ScheduledItem.task))
    )
    run = db.scalar(query)
    if run is None:
        raise NotFoundError("План не найден")
    get_project(db, user, run.project_id)
    return run


# ---------- «Что если» ----------

def what_if(
    db: Session, user: User, project_id: int, delays: dict[int, int], strategy_name: str
) -> dict:
    """Сравнивает обычный план и план, где задачи из delays длятся дольше.

    delays — сценарий: {id задачи: дополнительные часы}. Ничего не сохраняет.
    """
    project, tasks, links = _load(db, user, project_id)
    titles = {t.id: t.title for t in tasks}
    for task_id in delays:
        if task_id not in titles:
            # выполненные задачи в расчёт не входят — задерживаться им некуда
            raise NotFoundError("Задача не найдена среди невыполненных задач проекта")

    hours = user.work_hours_per_day
    before = _compute(project, tasks, links, hours, strategy_name)
    after = _compute(project, tasks, links, hours, strategy_name, delays)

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
        "delays": [{"task_id": t, "delay_hours": h} for t, h in delays.items()],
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