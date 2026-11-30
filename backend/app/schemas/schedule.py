from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

StrategyName = Literal["edf", "priority"]


class ScheduleCreate(BaseModel):
    strategy: StrategyName = "edf"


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


# ---------- «Что если» ----------

class WhatIfRequest(BaseModel):
    task_id: int
    delay_hours: int = Field(gt=0, le=1000)
    strategy: StrategyName = "edf"


class TaskShiftOut(BaseModel):
    task_id: int
    task_title: str
    old_end_date: date
    new_end_date: date
    shift_days: int
    is_late: bool


class WhatIfOut(BaseModel):
    task_id: int
    delay_hours: int
    strategy: str
    old_finish_date: date
    new_finish_date: date
    finish_shift_days: int
    was_feasible: bool
    is_feasible: bool
    new_warnings: list[str]
    changes: list[TaskShiftOut]


# ---------- Сравнение стратегий ----------

class StrategyResultOut(BaseModel):
    strategy: str
    is_feasible: bool
    finish_date: date
    late_tasks: int
    warnings: list[str]


class CompareOut(BaseModel):
    results: list[StrategyResultOut]
    recommended: str