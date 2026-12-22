from fastapi import APIRouter, Depends

from app.core.dependencies import get_current_user
from app.modules.organizations.schemas import OrganizationCreate, AddMemberRequest
from app.modules.organizations import service

router = APIRouter(prefix="/organizations", tags=["Organizations"])


@router.post("/")
def create_organization(
    data: OrganizationCreate, current_user: dict = Depends(get_current_user)
):
    organization = service.create_organization(
        name=data.name, user_id=current_user["_id"]
    )

    return {
        "message": "Organization created successfully",
        "organization": organization,
    }


@router.get("/")
def get_my_organizations(current_user: dict = Depends(get_current_user)):
    organizations = service.get_user_organizations(current_user["_id"])

    return {"organizations": organizations}


@router.post("/{organization_id}/members")
def add_organization_member(
    organization_id: str,
    data: AddMemberRequest,
    current_user: dict = Depends(get_current_user),
):
    result = service.add_member(
        organization_id=organization_id,
        email=str(data.email).lower(),
        current_user=current_user,
    )

    return {"message": "Member added successfully", "member": result}


@router.get("/{organization_id}/members")
def list_organization_members(
    organization_id: str, current_user: dict = Depends(get_current_user)
):
    members = service.get_organization_members(
        organization_id=organization_id, current_user=current_user
    )

    return {"members": members}


@router.delete("/{organization_id}/members/{user_id}")
def remove_organization_member(
    organization_id: str, user_id: str, current_user: dict = Depends(get_current_user)
):
    result = service.remove_member(
        organization_id=organization_id, user_id=user_id, current_user=current_user
    )

    return result
