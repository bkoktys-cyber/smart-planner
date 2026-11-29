from dataclasses import dataclass, field
from datetime import date, timedelta

from app.domain.scheduling.critical_path import compute_critical_path
from app.domain.scheduling.dependency_graph import DependencyGraph
from app.domain.scheduling.strategies import SchedulingStrategy


@dataclass(frozen=True)
class PlanTask:
    """Задача на входе алгоритма (без привязки к базе данных)."""

    id: int
    duration_hours: int
    priority: int = 3              # 1 — низкий, 5 — высокий
    deadline: date | None = None


@dataclass(frozen=True)
class ScheduledTask:
    """Место задачи в построенном плане."""

    task_id: int
    start_date: date
    end_date: date
    slack_hours: int
    is_critical: bool
    is_late: bool


@dataclass
class Schedule:
    strategy: str
    items: list[ScheduledTask]
    finish_date: date | None
    warnings: list[str] = field(default_factory=list)

    @property
    def is_feasible(self) -> bool:
        """План выполним, если ни одна задача не опаздывает к дедлайну."""
        return not any(item.is_late for item in self.items)


class WorkCalendar:
    """Рабочий календарь: раздаёт часы по дням, пропуская выходные."""

    def __init__(self, start: date, hours_per_day: int, skip_weekends: bool = True):
        self.hours_per_day = hours_per_day
        self.skip_weekends = skip_weekends
        self.day = start
        while not self._is_workday(self.day):
            self.day += timedelta(days=1)
        self.free = hours_per_day  # сколько часов осталось в текущем дне

    def _is_workday(self, d: date) -> bool:
        return not self.skip_weekends or d.weekday() < 5  # 5, 6 — суббота, воскресенье

    def _next_day(self) -> None:
        self.day += timedelta(days=1)
        while not self._is_workday(self.day):
            self.day += timedelta(days=1)
        self.free = self.hours_per_day

    def allocate(self, hours: int) -> tuple[date, date]:
        """Занять hours часов подряд. Возвращает (день начала, день окончания)."""
        if self.free == 0:
            self._next_day()
        start = self.day
        remaining = hours
        while True:
            used = min(self.free, remaining)
            self.free -= used
            remaining -= used
            if remaining == 0:
                return start, self.day
            self._next_day()


def build_schedule(
    tasks: list[PlanTask],
    links: list[tuple[int, int]],
    start_date: date,
    hours_per_day: int,
    strategy: SchedulingStrategy,
    skip_weekends: bool = True,
) -> Schedule:
    """Списочное планирование для одного исполнителя.

    Это алгоритм Кана, где из «готовых» задач каждый раз выбирается
    лучшая по стратегии, а её часы раскладываются по рабочему календарю.
    """
    if hours_per_day <= 0:
        raise ValueError("Рабочих часов в день должно быть больше нуля")
    if not tasks:
        return Schedule(strategy=strategy.name, items=[], finish_date=None)

    by_id = {t.id: t for t in tasks}
    graph = DependencyGraph(list(by_id), links)
    cpm = compute_critical_path(graph, {t.id: t.duration_hours for t in tasks})  # CycleError при цикле

    waiting = {t: len(graph.predecessors[t]) for t in graph.task_ids}
    ready = [t for t in graph.task_ids if waiting[t] == 0]
    calendar = WorkCalendar(start_date, hours_per_day, skip_weekends)
    items: list[ScheduledTask] = []
    warnings: list[str] = []

    while ready:
        ready.sort(key=lambda t: strategy.sort_key(by_id[t], cpm.timings[t].slack))
        task_id = ready.pop(0)
        task = by_id[task_id]

        start, end = calendar.allocate(task.duration_hours)
        is_late = task.deadline is not None and end > task.deadline
        if is_late:
            warnings.append(
                f"Задача {task_id} закончится {end:%d.%m.%Y}, "
                f"позже дедлайна {task.deadline:%d.%m.%Y}"
            )

        timing = cpm.timings[task_id]
        items.append(
            ScheduledTask(
                task_id=task_id,
                start_date=start,
                end_date=end,
                slack_hours=timing.slack,
                is_critical=timing.is_critical,
                is_late=is_late,
            )
        )

        for nxt in graph.successors[task_id]:
            waiting[nxt] -= 1
            if waiting[nxt] == 0:
                ready.append(nxt)

    return Schedule(
        strategy=strategy.name,
        items=items,
        finish_date=items[-1].end_date,
        warnings=warnings,
    )