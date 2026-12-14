from types import SimpleNamespace

from fastapi import HTTPException, Response

import pytest

from app.modules.users.schema import CreateUser, UserLogin
from app.modules.auth import router as auth


def test_register_user_success(monkeypatch):
    monkeypatch.setattr(auth.users_collection, "find_one", lambda query: None)
    monkeypatch.setattr(auth.users_collection, "insert_one", lambda data: SimpleNamespace(inserted_id="new-id"))
    monkeypatch.setattr(auth, "hash_password", lambda password: "hashed-password")
    user = CreateUser(full_name="Test User", email="test@example.com", password="password123")

    result = auth.register_user(user)

    assert result["id"] == "new-id"
    assert result["password"] == "hashed-password"


def test_register_user_rejects_duplicate(monkeypatch):
    monkeypatch.setattr(auth.users_collection, "find_one", lambda query: {"_id": "existing"})
    user = CreateUser(email="test@example.com", password="password123")

    with pytest.raises(HTTPException) as exc:
        auth.register_user(user)

    assert exc.value.status_code == 409


def test_login_user_success(monkeypatch):
    db_user = {"_id": "507f1f77bcf86cd799439011", "email": "test@example.com", "password": "hashed"}
    monkeypatch.setattr(auth.users_collection, "find_one", lambda query: db_user)
    monkeypatch.setattr(auth, "verify_password", lambda plain, hashed: True)
    monkeypatch.setattr(auth, "create_access_token", lambda user_id: "access-token")
    response = Response()

    result = auth.login_user(UserLogin(email="test@example.com", password="password123"), response)

    assert result == {"message": "Login Successful"}
    assert "access_token=access-token" in response.headers["set-cookie"]


def test_login_user_rejects_invalid_credentials(monkeypatch):
    monkeypatch.setattr(auth.users_collection, "find_one", lambda query: None)
    credentials = UserLogin(email="test@example.com", password="password123")

    with pytest.raises(HTTPException) as exc:
        auth.login_user(credentials, Response())

    assert exc.value.status_code == 401


def test_logout_user():
    response = Response()

    result = auth.logout_user(response)

    assert result == {"message": "Logged out"}
    assert "access_token" in response.headers["set-cookie"]
