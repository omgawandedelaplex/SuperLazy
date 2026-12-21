import pytest
from bson import ObjectId
from fastapi import HTTPException

from app.core import permissions


def test_require_organization_member_accepts_member(monkeypatch):
    user_id = ObjectId()
    organization_id = ObjectId()
    membership = {"role": "member"}

    monkeypatch.setattr(
        permissions.repository,
        "get_organization",
        lambda org_id: {"_id": org_id},
    )
    monkeypatch.setattr(
        permissions.repository,
        "get_membership",
        lambda user, org: membership,
    )

    assert permissions.require_organization_member(
        user_id,
        str(organization_id),
    ) == membership


def test_require_organization_member_rejects_non_member(monkeypatch):
    organization_id = ObjectId()

    monkeypatch.setattr(
        permissions.repository,
        "get_organization",
        lambda org_id: {"_id": org_id},
    )
    monkeypatch.setattr(
        permissions.repository,
        "get_membership",
        lambda user, org: None,
    )

    with pytest.raises(HTTPException) as exc:
        permissions.require_organization_member(
            ObjectId(),
            str(organization_id),
        )

    assert exc.value.status_code == 403
