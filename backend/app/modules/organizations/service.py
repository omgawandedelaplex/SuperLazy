from datetime import datetime, timezone
from bson import ObjectId

from fastapi import HTTPException

from app.modules.organizations import repository
from app.core.permissions import require_organization_member, require_organization_role


def create_organization(name: str, user_id):
    organization_data = {
        "name": name,
        "created_by": user_id,
        "created_at": datetime.now(timezone.utc),
    }

    organization_id = repository.create_organization(organization_data)

    membership_data = {
        "user_id": user_id,
        "organization_id": organization_id,
        "role": "owner",
        "joined_at": datetime.now(timezone.utc),
    }

    repository.create_membership(membership_data)

    return {"id": str(organization_id), "name": name, "role": "owner"}


def get_user_organizations(user_id):
    return repository.get_user_organizations(user_id)


def add_member(
    organization_id: str,
    email: str,
    current_user: dict
):
    # Only owners and admins can add members
    require_organization_role(
        user_id=current_user["_id"],
        organization_id=organization_id,
        allowed_roles=["owner", "admin"]
    )

    new_user = repository.get_user_by_email(email)

    if not new_user:
        raise HTTPException(
            status_code=404,
            detail="User with this email does not exist"
        )

    existing_membership = repository.get_membership(
        new_user["_id"],
        ObjectId(organization_id)
    )

    if existing_membership:
        raise HTTPException(
            status_code=409,
            detail="User is already a member"
        )

    membership_data = {
        "user_id": new_user["_id"],
        "organization_id": ObjectId(organization_id),
        "role": "member",
        "joined_at": datetime.now(timezone.utc)
    }

    repository.create_membership(membership_data)

    return {
        "user_id": str(new_user["_id"]),
        "email": new_user["email"],
        "role": "member"
    }

def get_organization_members(
    organization_id: str,
    current_user: dict
):
    require_organization_member(
        user_id=current_user["_id"],
        organization_id=organization_id
    )

    return repository.get_organization_members(
        ObjectId(organization_id)
    )