"""Наблюдатель за моделью User (шаблон «Наблюдатель»).

Аналог UserObserver в Laravel: методы реагируют на события жизненного цикла модели —
creating / created / updated / deleted. Подписка — в register() (аналог EventServiceProvider).
"""
import logging

from sqlalchemy import event, inspect

from app.models import User

logger = logging.getLogger("uspeyu.events")

_HIDDEN = {"password_hash"}  # значения этих полей в лог не пишем


class UserObserver:
    """Реакции на события жизненного цикла модели User."""

    @staticmethod
    def creating(mapper, connection, user: User) -> None:
        # before_insert: строки в базе ещё нет, поэтому id пока нет
        logger.info("[creating] Регистрация: %s", user.email)

    @staticmethod
    def created(mapper, connection, user: User) -> None:
        # after_insert: INSERT выполнен, у пользователя появился id
        logger.info("[created] Новый пользователь id=%s, %s", user.id, user.email)

    @staticmethod
    def updated(mapper, connection, user: User) -> None:
        # after_update: какие поля изменились — старое и новое значение
        changes = []
        for attr in inspect(user).attrs:
            history = attr.history
            if not history.has_changes():
                continue
            if attr.key in _HIDDEN:
                changes.append(f"{attr.key}: изменён")
            else:
                old = history.deleted[0] if history.deleted else None
                new = history.added[0] if history.added else None
                changes.append(f"{attr.key}: {old} -> {new}")
        if changes:
            logger.info("[updated] Пользователь id=%s: %s", user.id, "; ".join(changes))

    @staticmethod
    def deleted(mapper, connection, user: User) -> None:
        # after_delete: строка удалена из базы
        logger.info("[deleted] Пользователь id=%s удалён", user.id)


def register() -> None:
    """Подписываем наблюдателя на события модели (аналог EventServiceProvider в Laravel)."""
    event.listen(User, "before_insert", UserObserver.creating)
    event.listen(User, "after_insert", UserObserver.created)
    event.listen(User, "after_update", UserObserver.updated)
    event.listen(User, "after_delete", UserObserver.deleted)