import pytest

from app.domain.scheduling.critical_path import compute_critical_path
from app.domain.scheduling.dependency_graph import CycleError, DependencyGraph

TASKS = [1, 2, 3, 4, 5]
LINKS = [(1, 2), (2, 3), (1, 4), (3, 5), (4, 5)]
DURATIONS = {1: 4, 2: 6, 3: 10, 4: 8, 5: 4}


@pytest.fixture
def result():
    return compute_critical_path(DependencyGraph(TASKS, LINKS), DURATIONS)


def test_project_duration(result):
    assert result.duration == 24


def test_critical_tasks(result):
    assert result.critical_tasks == [1, 2, 3, 5]


def test_non_critical_task_has_slack(result):
    task4 = result.timings[4]
    assert task4.early_start == 4
    assert task4.late_start == 12
    assert task4.slack == 8
    assert not task4.is_critical


def test_task_waits_for_all_predecessors(result):
    # Задача 5 ждёт и задачу 3 (конец в 20), и задачу 4 (конец в 12)
    assert result.timings[5].early_start == 20


def test_single_task():
    res = compute_critical_path(DependencyGraph([1], []), {1: 5})
    assert res.duration == 5
    assert res.critical_tasks == [1]


def test_parallel_tasks_duration_is_longest():
    res = compute_critical_path(DependencyGraph([1, 2], []), {1: 3, 2: 7})
    assert res.duration == 7
    assert res.critical_tasks == [2]
    assert res.timings[1].slack == 4


def test_cycle_raises():
    graph = DependencyGraph([1, 2], [(1, 2), (2, 1)])
    with pytest.raises(CycleError):
        compute_critical_path(graph, {1: 1, 2: 1})


def test_missing_duration_raises():
    with pytest.raises(ValueError):
        compute_critical_path(DependencyGraph([1, 2], []), {1: 3})