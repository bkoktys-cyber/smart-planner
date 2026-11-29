from sqlalchemy import select
from sqlalchemy.orm import Session

from app.domain.scheduling.dependency_graph import DependencyGraph
from app.models import Task, TaskLink, User
from app.schemas.task import LinkCreate, TaskCreate, TaskUpdate
from app.services.errors import BusinessRuleError, ConflictError, NotFoundError
from app.services.project_service import get_project


# ---------- Задачи ----------

def get_task(db: Session, user: User, task_id: int) -> Task:
    task = db.get(Task, task_id)
    if task is None or task.project.user_id != user.id:
        raise NotFoundError("Задача не найдена")
    return task


def list_tasks(db: Session, user: User, project_id: int) -> list[Task]:
    project = get_project(db, user, project_id)
    query = select(Task).where(Task.project_id == project.id).order_by(Task.id)
    return list(db.scalars(query))


def create_task(db: Session, user: User, project_id: int, data: TaskCreate) -> Task:
    project = get_project(db, user, project_id)
    task = Task(project_id=project.id, **data.model_dump())
    db.add(task)
    db.commit()
    db.refresh(task)
    return task


def update_task(db: Session, user: User, task_id: int, data: TaskUpdate) -> Task:
    task = get_task(db, user, task_id)
    for field, value in data.model_dump(exclude_unset=True).items():
        setattr(task, field, value)
    db.commit()
    db.refresh(task)
    return task


def delete_task(db: Session, user: User, task_id: int) -> None:
    task = get_task(db, user, task_id)
    db.delete(task)
    db.commit()


# ---------- Связи между задачами ----------

def list_links(db: Session, user: User, project_id: int) -> list[TaskLink]:
    project = get_project(db, user, project_id)
    query = (
        select(TaskLink)
        .join(Task, TaskLink.successor_id == Task.id)
        .where(Task.project_id == project.id)
        .order_by(TaskLink.id)
    )
    return list(db.scalars(query))


def create_link(db: Session, user: User, project_id: int, data: LinkCreate) -> TaskLink:
    project = get_project(db, user, project_id)
    task_ids = set(db.scalars(select(Task.id).where(Task.project_id == project.id)))

    if data.predecessor_id not in task_ids or data.successor_id not in task_ids:
        raise NotFoundError("Обе задачи должны принадлежать этому проекту")
    if data.predecessor_id == data.successor_id:
        raise BusinessRuleError("Задача не может зависеть от самой себя")

    existing = [(link.predecessor_id, link.successor_id) for link in list_links(db, user, project_id)]
    new_pair = (data.predecessor_id, data.successor_id)
    if new_pair in existing:
        raise ConflictError("Такая связь уже есть")

    # Проверяем алгоритмом из ядра: не появится ли цикл после добавления связи
    cycle = DependencyGraph(list(task_ids), existing + [new_pair]).find_cycle()
    if cycle:
        raise BusinessRuleError("Связь создаст цикл: " + " → ".join(map(str, cycle)))

    link = TaskLink(predecessor_id=data.predecessor_id, successor_id=data.successor_id)
    db.add(link)
    db.commit()
    db.refresh(link)
    return link


def delete_link(db: Session, user: User, link_id: int) -> None:
    link = db.get(TaskLink, link_id)
    if link is None:
        raise NotFoundError("Связь не найдена")
    get_task(db, user, link.successor_id)  # проверка, что связь из проекта этого пользователя
    db.delete(link)
    db.commit()