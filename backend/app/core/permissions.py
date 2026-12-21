
from bson import ObjectId
from fastapi import HTTPException

from app.modules.organizations import repository


def require_organization_member(
    user_id: ObjectId,
    organization_id: str
):
    # Validate organization ID
    if not ObjectId.is_valid(organization_id):
        raise HTTPException(
            status_code=400,
            detail="Invalid organization ID"
        )

    org_id = ObjectId(organization_id)

    # Check whether organization exists
    organization = repository.get_organization(org_id)

    if not organization:
        raise HTTPException(
            status_code=404,
            detail="Organization not found"
        )

    # Check membership
    membership = repository.get_membership(
        user_id,
        org_id
    )

    if not membership:
        raise HTTPException(
            status_code=403,
            detail="You are not a member of this organization"
        )

    return membership


def require_organization_role(
    user_id: ObjectId,
    organization_id: str,
    allowed_roles: list[str]
):
    membership = require_organization_member(
        user_id,
        organization_id
    )

    if membership["role"] not in allowed_roles:
        raise HTTPException(
            status_code=403,
            detail="You don't have permission to perform this action"
        )

    return membership
