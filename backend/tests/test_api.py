"""Функциональные тесты API: запрос проходит всё приложение —
маршрут → зависимости (токен, роль) → сервис → база → ответ."""
from datetime import date, timedelta
from uuid import uuid4

from sqlalchemy import select

from app.models import User

PASSWORD = "test12345"


def register(client, name="Тест"):
    """Регистрирует нового пользователя и возвращает (email, заголовки с токеном)."""
    email = f"test-{uuid4().hex[:8]}@uspeyu.by"
    response = client.post("/api/auth/register", json={"email": email, "name": name, "password": PASSWORD})
    assert response.status_code == 201
    response = client.post("/api/auth/login", data={"username": email, "password": PASSWORD})
    assert response.status_code == 200
    return email, {"Authorization": f"Bearer {response.json()['access_token']}"}


def create_project(client, headers, title="Тестовый проект"):
    response = client.post("/api/projects", json={"title": title}, headers=headers)
    assert response.status_code == 201
    return response.json()["id"]


def create_task(client, headers, project_id, title, hours):
    response = client.post(
        f"/api/projects/{project_id}/tasks", json={"title": title, "duration_hours": hours}, headers=headers
    )
    assert response.status_code == 201
    return response.json()["id"]


def link(client, headers, project_id, before, after):
    return client.post(
        f"/api/projects/{project_id}/links", json={"predecessor_id": before, "successor_id": after}, headers=headers
    )


def test_register_login_and_profile(client):
    email = f"Test-{uuid4().hex[:8]}@USPEYU.by"
    response = client.post("/api/auth/register", json={"email": email, "name": "Тест", "password": PASSWORD})
    assert response.status_code == 201
    assert response.json()["email"] == email.lower()  # мутатор привёл почту к нижнему регистру

    again = client.post("/api/auth/register", json={"email": email.lower(), "name": "Тест", "password": PASSWORD})
    assert again.status_code == 409

    wrong = client.post("/api/auth/login", data={"username": email.lower(), "password": "wrong-password"})
    assert wrong.status_code == 401

    login = client.post("/api/auth/login", data={"username": email.lower(), "password": PASSWORD})
    assert login.status_code == 200
    headers = {"Authorization": f"Bearer {login.json()['access_token']}"}

    me = client.get("/api/auth/me", headers=headers)
    assert me.status_code == 200
    assert me.json()["role"] == "user"


def test_requests_without_valid_token_get_401(client):
    assert client.get("/api/projects").status_code == 401
    assert client.get("/api/projects", headers={"Authorization": "Bearer not-a-token"}).status_code == 401


def test_foreign_project_is_not_visible(client):
    _, owner = register(client, "Владелец")
    _, stranger = register(client, "Чужой")
    project_id = create_project(client, owner)

    assert client.get(f"/api/projects/{project_id}", headers=owner).status_code == 200
    assert client.get(f"/api/projects/{project_id}", headers=stranger).status_code == 404
    assert client.patch(f"/api/projects/{project_id}", json={"title": "Взлом"}, headers=stranger).status_code == 404
    assert client.delete(f"/api/projects/{project_id}", headers=stranger).status_code == 404
    assert client.get("/api/projects", headers=stranger).json() == []


def test_admin_role_is_read_from_database(client, db):
    email, headers = register(client)
    assert client.get("/api/users", headers=headers).status_code == 403

    # Повышаем роль прямо в базе — токен остаётся прежним
    user = db.scalar(select(User).where(User.email == email))
    user.role = "admin"
    db.commit()

    assert client.get("/api/users", headers=headers).status_code == 200


def test_link_that_creates_cycle_is_rejected(client):
    _, headers = register(client)
    project_id = create_project(client, headers)
    a = create_task(client, headers, project_id, "Задача A", 4)
    b = create_task(client, headers, project_id, "Задача B", 6)

    assert link(client, headers, project_id, a, b).status_code == 201
    response = link(client, headers, project_id, b, a)
    assert response.status_code == 400
    assert "цикл" in response.json()["detail"]


def test_schedule_finds_critical_path(client):
    _, headers = register(client)
    project_id = create_project(client, headers)
    a = create_task(client, headers, project_id, "Сбор требований", 4)
    b = create_task(client, headers, project_id, "Backend", 6)
    c = create_task(client, headers, project_id, "Дизайн логотипа", 2)
    assert link(client, headers, project_id, a, b).status_code == 201

    response = client.post(f"/api/projects/{project_id}/schedules", json={"strategy": "edf"}, headers=headers)
    assert response.status_code == 201
    plan = response.json()
    items = {item["task_id"]: item for item in plan["items"]}

    assert plan["is_feasible"] is True
    assert items[a]["is_critical"] and items[b]["is_critical"]  # цепочка A → B длиной 10 ч
    assert not items[c]["is_critical"]
    assert items[c]["slack_hours"] == 8  # C можно задержать на 10 − 2 = 8 часов

    # Сохранённый план открывается с тем же составом задач
    saved = client.get(f"/api/schedules/{plan['id']}", headers=headers)
    assert saved.status_code == 200
    assert {item["task_id"] for item in saved.json()["items"]} == {a, b, c}


def test_invalid_data_returns_422(client):
    _, headers = register(client)
    project_id = create_project(client, headers)

    zero_hours = client.post(
        f"/api/projects/{project_id}/tasks", json={"title": "Ноль часов", "duration_hours": 0}, headers=headers
    )
    assert zero_hours.status_code == 422

    yesterday = (date.today() - timedelta(days=1)).isoformat()
    past = client.post("/api/projects", json={"title": "Прошлое", "deadline": yesterday}, headers=headers)
    assert past.status_code == 422