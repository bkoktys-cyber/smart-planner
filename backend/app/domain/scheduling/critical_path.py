from dataclasses import dataclass

from app.domain.scheduling.dependency_graph import DependencyGraph


@dataclass(frozen=True)
class TaskTiming:
    """Сроки одной задачи в часах от начала проекта."""

    early_start: int
    early_finish: int
    late_start: int
    late_finish: int

    @property
    def slack(self) -> int:
        """Резерв: на сколько часов задачу можно задержать без сдвига проекта."""
        return self.late_start - self.early_start

    @property
    def is_critical(self) -> bool:
        return self.slack == 0


@dataclass(frozen=True)
class CriticalPathResult:
    duration: int                      # минимальная длительность проекта, часов
    timings: dict[int, TaskTiming]     # сроки каждой задачи
    critical_tasks: list[int]          # задачи с нулевым резервом, по порядку


def compute_critical_path(graph: DependencyGraph, durations: dict[int, int]) -> CriticalPathResult:
    """Метод критического пути (CPM): проход вперёд и проход назад по графу."""
    if set(durations) != set(graph.task_ids):
        raise ValueError("Длительность должна быть указана для каждой задачи графа")

    order = graph.topological_order()  # бросит CycleError, если есть цикл

    # Проход вперёд: как рано можно начать и закончить каждую задачу
    early_start: dict[int, int] = {}
    early_finish: dict[int, int] = {}
    for task in order:
        early_start[task] = max(
            (early_finish[p] for p in graph.predecessors[task]), default=0
        )
        early_finish[task] = early_start[task] + durations[task]

    duration = max(early_finish.values(), default=0)

    # Проход назад: как поздно можно, чтобы проект не сдвинулся
    late_start: dict[int, int] = {}
    late_finish: dict[int, int] = {}
    for task in reversed(order):
        late_finish[task] = min(
            (late_start[s] for s in graph.successors[task]), default=duration
        )
        late_start[task] = late_finish[task] - durations[task]

    timings = {
        task: TaskTiming(
            early_start=early_start[task],
            early_finish=early_finish[task],
            late_start=late_start[task],
            late_finish=late_finish[task],
        )
        for task in order
    }
    critical_tasks = [task for task in order if timings[task].is_critical]
    return CriticalPathResult(duration=duration, timings=timings, critical_tasks=critical_tasks)