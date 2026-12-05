from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator


class UserRegister(BaseModel):
    email: EmailStr
    name: str = Field(min_length=1, max_length=100)
    password: str = Field(min_length=8)

    @field_validator("password")
    @classmethod
    def password_fits_bcrypt(cls, value: str) -> str:
        if len(value.encode("utf-8")) > 72:
            raise ValueError("Пароль слишком длинный")
        return value


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    email: EmailStr
    name: str
    role: str
    work_hours_per_day: int
    created_at: datetime


class UserUpdate(BaseModel):
    """Что пользователь может поменять в своём профиле. Все поля необязательные."""

    name: str | None = Field(default=None, min_length=1, max_length=100)
    work_hours_per_day: int | None = Field(default=None, ge=1, le=12)

    @field_validator("name")
    @classmethod
    def name_not_blank(cls, value: str | None) -> str | None:
        if value is not None and not value.strip():
            raise ValueError("Имя не может быть пустым")
        return value.strip() if value else value


class RoleUpdate(BaseModel):
    role: Literal["user", "admin"]


class UserAdminOut(UserOut):
    """Пользователь в списке для админа: всё из UserOut плюс число проектов."""

    projects_count: int


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"