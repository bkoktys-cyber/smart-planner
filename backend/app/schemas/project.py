from datetime import date, datetime

from pydantic import BaseModel, ConfigDict, Field, field_validator


def check_not_in_past(value: date | None) -> date | None:
    if value is not None and value < date.today():
        raise ValueError("Дедлайн не может быть в прошлом")
    return value


class ProjectCreate(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    description: str | None = None
    start_date: date | None = None
    deadline: date | None = None

    @field_validator("deadline")
    @classmethod
    def deadline_not_in_past(cls, value):
        return check_not_in_past(value)


class ProjectUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=200)
    description: str | None = None
    start_date: date | None = None
    deadline: date | None = None

    @field_validator("deadline")
    @classmethod
    def deadline_not_in_past(cls, value):
        return check_not_in_past(value)


class ProjectOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    title: str
    description: str | None
    start_date: date
    deadline: date | None
    created_at: datetime