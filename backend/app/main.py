import logging

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.api import auth, projects, schedules, tasks, users
from app.core.request_logging import log_requests
from app.observers.user_observer import register as register_user_observer
from app.services.errors import BusinessRuleError, ConflictError, NotFoundError, ServiceError

# Наши сообщения (логгеры "uspeyu.*") выводим в консоль
logging.basicConfig(level=logging.INFO, format="%(levelname)s:     %(message)s")

app = FastAPI(title="Smart Planner API")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
# Своё middleware: срабатывает на каждый запрос
app.middleware("http")(log_requests)
# Подписываем наблюдателей на события моделей
register_user_observer()

app.include_router(auth.router)
app.include_router(users.router)
app.include_router(projects.router)
app.include_router(tasks.router)
app.include_router(schedules.router)

ERROR_STATUS = {NotFoundError: 404, ConflictError: 409, BusinessRuleError: 400}


@app.exception_handler(ServiceError)
def handle_service_error(request: Request, exc: ServiceError):
    """Превращаем ошибки сервисов в HTTP-ответы — в одном месте для всего приложения."""
    code = next((c for cls, c in ERROR_STATUS.items() if isinstance(exc, cls)), 400)
    return JSONResponse(status_code=code, content={"detail": str(exc)})


@app.get("/api/health")
def health():
    return {"status": "ok"}