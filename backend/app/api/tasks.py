from fastapi import APIRouter, status

from app.api.deps import CurrentUser, DbSession
from app.schemas.task import LinkCreate, LinkOut, TaskCreate, TaskOut, TaskUpdate
from app.services import task_service

router = APIRouter(tags=["tasks"])


@router.get("/api/projects/{project_id}/tasks", response_model=list[TaskOut])
def list_tasks(project_id: int, user: CurrentUser, db: DbSession):
    return task_service.list_tasks(db, user, project_id)


@router.post("/api/projects/{project_id}/tasks", response_model=TaskOut,
             status_code=status.HTTP_201_CREATED)
def create_task(project_id: int, data: TaskCreate, user: CurrentUser, db: DbSession):
    return task_service.create_task(db, user, project_id, data)


@router.patch("/api/tasks/{task_id}", response_model=TaskOut)
def update_task(task_id: int, data: TaskUpdate, user: CurrentUser, db: DbSession):
    return task_service.update_task(db, user, task_id, data)


@router.delete("/api/tasks/{task_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_task(task_id: int, user: CurrentUser, db: DbSession) -> None:
    task_service.delete_task(db, user, task_id)


@router.get("/api/projects/{project_id}/links", response_model=list[LinkOut])
def list_links(project_id: int, user: CurrentUser, db: DbSession):
    return task_service.list_links(db, user, project_id)


@router.post("/api/projects/{project_id}/links", response_model=LinkOut,
             status_code=status.HTTP_201_CREATED)
def create_link(project_id: int, data: LinkCreate, user: CurrentUser, db: DbSession):
    return task_service.create_link(db, user, project_id, data)


@router.delete("/api/links/{link_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_link(link_id: int, user: CurrentUser, db: DbSession) -> None:
    task_service.delete_link(db, user, link_id)
    