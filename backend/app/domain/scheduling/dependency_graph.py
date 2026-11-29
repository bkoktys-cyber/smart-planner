from collections import deque


class CycleError(Exception):
    """В зависимостях есть цикл — план построить невозможно."""

    def __init__(self, cycle: list[int]):
        self.cycle = cycle
        super().__init__("Циклическая зависимость: " + " -> ".join(map(str, cycle)))


class DependencyGraph:
    """Граф зависимостей: вершины — задачи, стрелка before -> after
    означает «after можно начать только после before»."""

    def __init__(self, task_ids: list[int], links: list[tuple[int, int]]):
        self.task_ids = list(task_ids)
        self.successors = {t: [] for t in self.task_ids}    # кто идёт ПОСЛЕ задачи
        self.predecessors = {t: [] for t in self.task_ids}  # кто должен быть ДО задачи

        for before, after in links:
            if before not in self.successors or after not in self.successors:
                raise ValueError(f"Связь {before} -> {after} ссылается на неизвестную задачу")
            self.successors[before].append(after)
            self.predecessors[after].append(before)

    def find_cycle(self) -> list[int] | None:
        """Поиск цикла обходом в глубину (DFS).

        Цвета вершин:
          WHITE — ещё не посещали,
          GRAY  — сейчас в пути (зашли, но не вышли),
          BLACK — полностью обработали.
        Если из GRAY-вершины пришли в другую GRAY-вершину — это цикл.
        """
        WHITE, GRAY, BLACK = 0, 1, 2
        color = {t: WHITE for t in self.task_ids}
        parent: dict[int, int] = {}

        def dfs(node: int) -> list[int] | None:
            color[node] = GRAY
            for nxt in self.successors[node]:
                if color[nxt] == GRAY:
                    # Цикл найден: восстанавливаем путь nxt -> ... -> node -> nxt
                    cycle = [node]
                    cur = node
                    while cur != nxt:
                        cur = parent[cur]
                        cycle.append(cur)
                    cycle.reverse()
                    cycle.append(nxt)
                    return cycle
                if color[nxt] == WHITE:
                    parent[nxt] = node
                    found = dfs(nxt)
                    if found:
                        return found
            color[node] = BLACK
            return None

        for t in self.task_ids:
            if color[t] == WHITE:
                found = dfs(t)
                if found:
                    return found
        return None

    def topological_order(self) -> list[int]:
        """Топологическая сортировка алгоритмом Кана.

        1. Считаем, сколько у каждой задачи невыполненных предшественников.
        2. Задачи, у которых их 0, можно делать сразу — кладём в очередь.
        3. Берём задачу из очереди, «выполняем» её и уменьшаем счётчик у тех,
           кто от неё зависел. Если у кого-то счётчик стал 0 — в очередь.
        4. Если в итоге выполнили не все задачи — значит, есть цикл.
        """
        in_degree = {t: len(self.predecessors[t]) for t in self.task_ids}
        queue = deque(t for t in self.task_ids if in_degree[t] == 0)
        order: list[int] = []

        while queue:
            node = queue.popleft()
            order.append(node)
            for nxt in self.successors[node]:
                in_degree[nxt] -= 1
                if in_degree[nxt] == 0:
                    queue.append(nxt)

        if len(order) != len(self.task_ids):
            raise CycleError(self.find_cycle() or [])
        return order