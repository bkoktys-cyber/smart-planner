import pytest

from app.domain.scheduling.dependency_graph import CycleError, DependencyGraph

# Пример проекта из объяснения: 1 -> 2 -> 3 -> 5, 1 -> 4 -> 5
TASKS = [1, 2, 3, 4, 5]
LINKS = [(1, 2), (2, 3), (1, 4), (3, 5), (4, 5)]


def test_order_respects_dependencies():
    order = DependencyGraph(TASKS, LINKS).topological_order()
    position = {task: i for i, task in enumerate(order)}
    for before, after in LINKS:
        assert position[before] < position[after]


def test_order_for_example_project():
    assert DependencyGraph(TASKS, LINKS).topological_order() == [1, 2, 4, 3, 5]


def test_no_cycle_in_example_project():
    assert DependencyGraph(TASKS, LINKS).find_cycle() is None


def test_independent_tasks_are_all_included():
    order = DependencyGraph([10, 20, 30], []).topological_order()
    assert sorted(order) == [10, 20, 30]


def test_empty_project():
    assert DependencyGraph([], []).topological_order() == []


def test_cycle_is_found():
    graph = DependencyGraph([1, 2, 3], [(1, 2), (2, 3), (3, 1)])
    cycle = graph.find_cycle()
    assert cycle is not None
    assert cycle[0] == cycle[-1]          # цикл замыкается
    assert set(cycle) == {1, 2, 3}


def test_topological_order_raises_on_cycle():
    graph = DependencyGraph([1, 2, 3], [(1, 2), (2, 3), (3, 1)])
    with pytest.raises(CycleError):
        graph.topological_order()


def test_link_to_unknown_task_is_rejected():
    with pytest.raises(ValueError):
        DependencyGraph([1, 2], [(1, 99)])