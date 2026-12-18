import jwt
import pytest

from app.core.config import settings
from app.core.security import (
    create_access_token,
    decode_access_token,
    hash_password,
    verify_password,
)


def test_hash_and_verify_password():
    hashed = hash_password("correct-password")

    assert hashed != "correct-password"
    assert verify_password("correct-password", hashed) is True
    assert verify_password("wrong-password", hashed) is False


def test_create_and_decode_access_token():
    token = create_access_token("507f1f77bcf86cd799439011")

    payload = decode_access_token(token)

    assert payload["sub"] == "507f1f77bcf86cd799439011"
    assert "exp" in payload


def test_decode_access_token_rejects_invalid_signature():
    token = jwt.encode({"sub": "user", "exp": 4102444800}, "wrong-secret", algorithm=settings.ALGORITHM)

    with pytest.raises(jwt.PyJWTError):
        decode_access_token(token)
