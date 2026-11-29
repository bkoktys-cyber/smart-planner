class ServiceError(Exception):
    """Базовая ошибка бизнес-логики. В HTTP-ответ её превращает main.py."""


class NotFoundError(ServiceError):
    """Объект не найден или принадлежит другому пользователю."""


class ConflictError(ServiceError):
    """Такой объект уже существует."""


class BusinessRuleError(ServiceError):
    """Нарушено правило предметной области (например, цикл в зависимостях)."""