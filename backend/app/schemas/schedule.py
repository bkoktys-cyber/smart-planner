from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict


class ScheduleCreate(BaseModel):
    strategy: Literal["edf", "priority"] = "edf"


class ScheduledItemOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    task_id: int
    task_title: str
    start_date: date
    end_date: date
    slack_hours: int
    is_critical: bool
    is_late: bool


class ScheduleSummaryOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    project_id: int
    strategy: str
    is_feasible: bool
    finish_date: date | None
    warnings: list[str]
    created_at: datetime


class ScheduleOut(ScheduleSummaryOut):
    items: list[ScheduledItemOut]