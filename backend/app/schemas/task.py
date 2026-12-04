from datetime import date
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.schemas.project import check_not_in_past

TaskStatus = Literal["todo", "in_progress", "done"]


class TaskCreate(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    duration_hours: int = Field(gt=0, le=1000)
    priority: int = Field(default=3, ge=1, le=5)
    deadline: date | None = None
    @field_validator("deadline")
    @classmethod
    def deadline_not_in_past(cls, value):
        return check_not_in_past(value)


class TaskUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=200)
    duration_hours: int | None = Field(default=None, gt=0, le=1000)
    priority: int | None = Field(default=None, ge=1, le=5)
    deadline: date | None = None
    status: TaskStatus | None = None
    @field_validator("deadline")
    @classmethod
    def deadline_not_in_past(cls, value):
        return check_not_in_past(value)


class TaskOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    project_id: int
    title: str
    duration_hours: int
    priority: int
    deadline: date | None
    status: str


class LinkCreate(BaseModel):
    predecessor_id: int  # задача, которая должна быть ДО
    successor_id: int    # задача, которая идёт ПОСЛЕ


class LinkOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    predecessor_id: int
    successor_id: int

