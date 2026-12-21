
from pydantic import BaseModel, Field, EmailStr
from typing import Literal


class OrganizationCreate(BaseModel):
    name: str = Field(min_length=2, max_length=100)


class OrganizationOut(BaseModel):
    id: str
    name: str


class OrganizationMemberOut(BaseModel):
    user_id: str
    organization_id: str
    role: Literal["owner", "admin", "member"]


class AddMemberRequest(BaseModel):
    email: EmailStr
