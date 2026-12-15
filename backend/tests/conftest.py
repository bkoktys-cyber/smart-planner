"""Общие фикстуры для функциональных тестов API.

Каждый тест работает внутри транзакции, которая в конце откатывается:
тесты создают пользователей и проекты, но в базе после прогона ничего не остаётся.
"""
import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.database import engine, get_db
from app.main import app


@pytest.fixture
def db():
    connection = engine.connect()
    transaction = connection.begin()
    # commit() внутри сервисов превращается в «точку сохранения», а не в настоящий COMMIT
    session = Session(bind=connection, autoflush=False, join_transaction_mode="create_savepoint")
    try:
        yield session
    finally:
        session.close()
        transaction.rollback()  # откатываем всё, что тест сделал
        connection.close()


@pytest.fixture
def client(db):
    # Подменяем зависимость get_db: приложение работает с нашей сессией
    app.dependency_overrides[get_db] = lambda: db
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()