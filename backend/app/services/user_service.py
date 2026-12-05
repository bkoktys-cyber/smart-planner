from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models import Project, User
from app.schemas.user import UserAdminOut, UserOut, UserUpdate
from app.services.errors import BusinessRuleError, NotFoundError


def list_users(db: Session) -> list[User]:
    return list(db.scalars(select(User).order_by(User.id)))


def list_users_with_stats(db: Session) -> list[UserAdminOut]:
    """Все пользователи и число проектов у каждого — одним SQL-запросом.

    LEFT JOIN — чтобы попали и пользователи без проектов (у них count = 0).
    """
    query = (
        select(User, func.count(Project.id))
        .outerjoin(Project, Project.user_id == User.id)
        .group_by(User.id)
        .order_by(User.id)
    )
    return [
        UserAdminOut(**UserOut.model_validate(user).model_dump(), projects_count=count)
        for user, count in db.execute(query).all()
    ]


def update_profile(db: Session, user: User, data: UserUpdate) -> User:
    """Меняет только переданные поля профиля."""
    for field, value in data.model_dump(exclude_none=True).items():
        setattr(user, field, value)
    db.commit()
    db.refresh(user)
    return user


def set_role(db: Session, admin: User, user_id: int, role: str) -> User:
    """Админ меняет роль другому пользователю."""
    if user_id == admin.id:
        # иначе последний админ может случайно разжаловать сам себя
        raise BusinessRuleError("Нельзя изменить роль самому себе")
    user = db.get(User, user_id)
    if user is None:
        raise NotFoundError("Пользователь не найден")
    user.role = role
    db.commit()
    db.refresh(user)
    return user