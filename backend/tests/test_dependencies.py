from bson import ObjectId
from fastapi import HTTPException
import jwt
import pytest

from app.core import dependencies


def test_get_current_user_success(monkeypatch):
    user_id = ObjectId()
    user = {"_id": user_id, "email": "test@example.com"}

    monkeypatch.setattr(dependencies, "decode_access_token", lambda token: {"sub": str(user_id)})
    monkeypatch.setattr(dependencies.users_collection, "find_one", lambda query: user)

    assert dependencies.get_current_user("valid-token") == user


def test_get_current_user_missing_cookie():
    with pytest.raises(HTTPException) as exc:
        dependencies.get_current_user(None)

    assert exc.value.status_code == 401


def test_get_current_user_rejects_invalid_token(monkeypatch):
    def invalid_token(token):
        raise jwt.InvalidTokenError()

    monkeypatch.setattr(dependencies, "decode_access_token", invalid_token)

    with pytest.raises(HTTPException) as exc:
        dependencies.get_current_user("bad-token")

    assert exc.value.status_code == 401


def test_get_current_user_rejects_unknown_user(monkeypatch):
    monkeypatch.setattr(dependencies, "decode_access_token", lambda token: {"sub": str(ObjectId())})
    monkeypatch.setattr(dependencies.users_collection, "find_one", lambda query: None)

    with pytest.raises(HTTPException) as exc:
        dependencies.get_current_user("valid-token")

    assert exc.value.status_code == 401
