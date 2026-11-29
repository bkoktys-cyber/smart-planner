from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Project, User
from app.schemas.project import ProjectCreate, ProjectUpdate
from app.services.errors import NotFoundError


def list_projects(db: Session, user: User) -> list[Project]:
    query = select(Project).where(Project.user_id == user.id).order_by(Project.id)
    return list(db.scalars(query))


def get_project(db: Session, user: User, project_id: int) -> Project:
    project = db.get(Project, project_id)
    if project is None or project.user_id != user.id:
        raise NotFoundError("Проект не найден")
    return project


def create_project(db: Session, user: User, data: ProjectCreate) -> Project:
    # exclude_none: незаполненные поля не передаём, чтобы сработали значения по умолчанию в БД
    project = Project(user_id=user.id, **data.model_dump(exclude_none=True))
    db.add(project)
    db.commit()
    db.refresh(project)
    return project


def update_project(db: Session, user: User, project_id: int, data: ProjectUpdate) -> Project:
    project = get_project(db, user, project_id)
    # exclude_unset: меняем только те поля, которые реально прислали
    for field, value in data.model_dump(exclude_unset=True).items():
        setattr(project, field, value)
    db.commit()
    db.refresh(project)
    return project


def delete_project(db: Session, user: User, project_id: int) -> None:
    project = get_project(db, user, project_id)
    db.delete(project)
    db.commit()