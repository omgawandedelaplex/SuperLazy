from bson import ObjectId
from fastapi import HTTPException
import pytest

from app.modules.users import router as user


def test_get_current_user_alias():
    current = {"_id": "user-id", "email": "test@example.com"}

    assert user.get_current_user(current) == current


def test_get_users(monkeypatch):
    fake_users = [
        {"_id": "1", "full_name": "Om", "email": "om@example.com"},
        {"_id": "2", "full_name": "Ramesh", "email": "ramesh@example.com"},
    ]

    class Cursor:
        def skip(self, value):
            return self

        def limit(self, value):
            return fake_users

    monkeypatch.setattr(user.users_collection, "find", lambda: Cursor())

    result = user.get_users(page=2, limit=10, current_user={"_id": "user-id"})

    assert result == fake_users


def test_get_user_by_id_success(monkeypatch):
    user_id = ObjectId()
    fake_user = {"_id": user_id, "email": "test@example.com"}
    monkeypatch.setattr(user.users_collection, "find_one", lambda query: fake_user)

    assert user.get_user_by_id(str(user_id)) == fake_user


def test_get_user_by_id_invalid_id():
    with pytest.raises(HTTPException) as exc:
        user.get_user_by_id("invalid")

    assert exc.value.status_code == 400


def test_get_user_by_id_not_found(monkeypatch):
    user_id = ObjectId()
    monkeypatch.setattr(user.users_collection, "find_one", lambda query: None)

    with pytest.raises(HTTPException) as exc:
        user.get_user_by_id(str(user_id))

    assert exc.value.status_code == 404
