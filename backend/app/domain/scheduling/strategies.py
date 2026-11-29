from datetime import date
from typing import Protocol


class SchedulingStrategy(Protocol):
    """Общий интерфейс стратегий: по задаче и её резерву вернуть ключ сортировки.
    Чем меньше ключ — тем раньше задача попадёт в план."""

    name: str

    def sort_key(self, task, slack: int) -> tuple: ...


class EdfStrategy:
    """Earliest Deadline First: сначала ближайший дедлайн,
    при равенстве — меньший резерв, затем более высокий приоритет."""

    name = "edf"

    def sort_key(self, task, slack: int) -> tuple:
        return (task.deadline or date.max, slack, -task.priority)


class PriorityStrategy:
    """Сначала более высокий приоритет, затем ближайший дедлайн, затем меньший резерв."""

    name = "priority"

    def sort_key(self, task, slack: int) -> tuple:
        return (-task.priority, task.deadline or date.max, slack)


STRATEGIES: dict[str, SchedulingStrategy] = {
    EdfStrategy.name: EdfStrategy(),
    PriorityStrategy.name: PriorityStrategy(),
}