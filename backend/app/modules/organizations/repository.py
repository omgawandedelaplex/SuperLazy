from bson import ObjectId
from app.infrastructure.database.mongodb import (
    organizations_collection,
    organization_members_collection,
    users_collection,
)


def create_organization(data: dict):
    result = organizations_collection.insert_one(data)
    return result.inserted_id


def get_organization(organization_id: ObjectId):
    return organizations_collection.find_one({"_id": organization_id})


def create_membership(data: dict):
    result = organization_members_collection.insert_one(data)
    return result.inserted_id


def get_user_organizations(user_id):
    memberships = organization_members_collection.find({"user_id": user_id})

    organizations = []

    for membership in memberships:
        organization = organizations_collection.find_one(
            {"_id": membership["organization_id"]}
        )

        if organization:
            organizations.append(
                {
                    "id": str(organization["_id"]),
                    "name": organization["name"],
                    "role": membership["role"],
                }
            )

    return organizations


def get_user_by_email(email: str):
    return users_collection.find_one({"email": email})


def get_membership(user_id: ObjectId, organization_id: ObjectId):
    return organization_members_collection.find_one(
        {"user_id": user_id, "organization_id": organization_id}
    )


def create_membership(data: dict):
    result = organization_members_collection.insert_one(data)
    return result.inserted_id


def get_organization_members(organization_id: ObjectId):
    memberships = list(
        organization_members_collection.find({"organization_id": organization_id})
    )

    user_ids = [membership["user_id"] for membership in memberships]

    users = users_collection.find(
        {"_id": {"$in": user_ids}}, {"_id": 1, "full_name": 1, "email": 1}
    )

    users_by_id = {user["_id"]: user for user in users}

    members = []

    for membership in memberships:
        user = users_by_id.get(membership["user_id"])

        if user:
            members.append(
                {
                    "user_id": str(user["_id"]),
                    "full_name": user.get("full_name"),
                    "email": user["email"],
                    "role": membership["role"],
                }
            )

    return members


def delete_membership(user_id: ObjectId, organization_id: ObjectId):
    result = organization_members_collection.delete_one(
        {"user_id": user_id, "organization_id": organization_id}
    )

    return result.deleted_count > 0
