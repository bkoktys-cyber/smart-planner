from fastapi import APIRouter, status

from app.api.deps import CurrentUser, DbSession
from app.schemas.schedule import (
    CompareOut,
    ScheduleCreate,
    ScheduleOut,
    ScheduleSummaryOut,
    WhatIfOut,
    WhatIfRequest,
)
from app.services import schedule_service

router = APIRouter(tags=["schedules"])


@router.post("/api/projects/{project_id}/schedules", response_model=ScheduleOut,
             status_code=status.HTTP_201_CREATED)
def build_schedule(project_id: int, data: ScheduleCreate, user: CurrentUser, db: DbSession):
    return schedule_service.build_project_schedule(db, user, project_id, data.strategy)


@router.get("/api/projects/{project_id}/schedules", response_model=list[ScheduleSummaryOut])
def list_schedules(project_id: int, user: CurrentUser, db: DbSession):
    return schedule_service.list_schedules(db, user, project_id)


@router.get("/api/schedules/{schedule_id}", response_model=ScheduleOut)
def get_schedule(schedule_id: int, user: CurrentUser, db: DbSession):
    return schedule_service.get_schedule(db, user, schedule_id)


@router.post("/api/projects/{project_id}/what-if", response_model=WhatIfOut)
def what_if(project_id: int, data: WhatIfRequest, user: CurrentUser, db: DbSession):
    # Список задержек из запроса → словарь {задача: часы}, который понимает расчёт
    delays = {d.task_id: d.delay_hours for d in data.delays}
    return schedule_service.what_if(db, user, project_id, delays, data.strategy)


@router.get("/api/projects/{project_id}/compare-strategies", response_model=CompareOut)
def compare_strategies(project_id: int, user: CurrentUser, db: DbSession):
    return schedule_service.compare_strategies(db, user, project_id)