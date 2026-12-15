"""Middleware: пишет в консоль каждый запрос — метод, адрес, код ответа,
время и сколько SQL-запросов к базе он сделал."""
import logging
import time
from contextvars import ContextVar

from fastapi import Request
from sqlalchemy import event

from app.database import engine

logger = logging.getLogger("uspeyu.requests")

# Счётчик SQL-запросов для текущего HTTP-запроса
_sql_count: ContextVar[list[int] | None] = ContextVar("sql_count", default=None)


@event.listens_for(engine, "before_cursor_execute")
def _count_sql(conn, cursor, statement, parameters, context, executemany):
    """Событие SQLAlchemy: срабатывает перед каждым SQL-запросом к базе."""
    counter = _sql_count.get()
    if counter is not None:
        counter[0] += 1


async def log_requests(request: Request, call_next):
    counter = [0]
    _sql_count.set(counter)
    started = time.perf_counter()
    response = await call_next(request)  # передаём запрос дальше: в маршрут и обратно
    ms = (time.perf_counter() - started) * 1000
    logger.info(
        "%s %s -> %s (%.0f ms, SQL: %d)",
        request.method, request.url.path, response.status_code, ms, counter[0],
    )
    return response