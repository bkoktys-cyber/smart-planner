from datetime import date

import pytest

from app.domain.scheduling.dependency_graph import CycleError
from app.domain.scheduling.scheduler import PlanTask, build_schedule
from app.domain.scheduling.strategies import EdfStrategy, PriorityStrategy

MONDAY = date(2026, 11, 30)

TASKS = [
    PlanTask(id=1, duration_hours=4),
    PlanTask(id=2, duration_hours=6),
    PlanTask(id=3, duration_hours=10),
    PlanTask(id=4, duration_hours=8),
    PlanTask(id=5, duration_hours=4),
]
LINKS = [(1, 2), (2, 3), (1, 4), (3, 5), (4, 5)]


def build(tasks=TASKS, links=LINKS, start=MONDAY, hours=6, strategy=None):
    return build_schedule(tasks, links, start, hours, strategy or EdfStrategy())


def test_dependencies_are_respected():
    plan = {item.task_id: item for item in build().items}
    for before, after in LINKS:
        assert plan[before].end_date <= plan[after].start_date


def test_critical_tasks_go_first():
    # После задачи 1 готовы 2 (критическая) и 4 (резерв 8 ч) — первой берётся 2
    order = [item.task_id for item in build().items]
    assert order == [1, 2, 3, 4, 5]


def test_finish_date_skips_weekend():
    # 32 часа по 6 в день: пн–пт = 30 ч, оставшиеся 2 ч — в следующий понедельник
    assert build().finish_date == date(2026, 12, 7)


def test_no_work_on_weekends():
    for item in build().items:
        assert item.start_date.weekday() < 5
        assert item.end_date.weekday() < 5


def test_start_on_saturday_moves_to_monday():
    schedule = build(start=date(2026, 12, 5))  # суббота
    assert schedule.items[0].start_date == date(2026, 12, 7)


def test_edf_meets_deadline_where_priority_fails():
    tasks = [
        PlanTask(id=1, duration_hours=4, priority=5, deadline=date(2026, 12, 10)),
        PlanTask(id=2, duration_hours=4, priority=1, deadline=MONDAY),
    ]
    edf = build(tasks=tasks, links=[], hours=4, strategy=EdfStrategy())
    by_priority = build(tasks=tasks, links=[], hours=4, strategy=PriorityStrategy())

    assert edf.is_feasible
    assert not by_priority.is_feasible
    assert len(by_priority.warnings) == 1


def test_cycle_raises():
    tasks = [PlanTask(id=1, duration_hours=2), PlanTask(id=2, duration_hours=2)]
    with pytest.raises(CycleError):
        build(tasks=tasks, links=[(1, 2), (2, 1)])


def test_empty_project():
    schedule = build(tasks=[], links=[])
    assert schedule.items == []
    assert schedule.finish_date is None


def test_zero_hours_per_day_rejected():
    with pytest.raises(ValueError):
        build(hours=0)