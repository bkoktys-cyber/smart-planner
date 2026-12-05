from fastapi import APIRouter, Depends

from app.api.deps import CurrentUser, DbSession, require_admin
from app.schemas.user import RoleUpdate, UserAdminOut, UserOut
from app.services import user_service

router = APIRouter(prefix="/api/users", tags=["users"])


@router.get("", response_model=list[UserAdminOut], dependencies=[Depends(require_admin)])
def list_users(db: DbSession):
    return user_service.list_users_with_stats(db)


@router.patch("/{user_id}/role", response_model=UserOut, dependencies=[Depends(require_admin)])
def set_role(user_id: int, data: RoleUpdate, admin: CurrentUser, db: DbSession):
    return user_service.set_role(db, admin, user_id, data.role)