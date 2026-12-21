
from pymongo import MongoClient, ASCENDING
from app.core.config import settings

client = MongoClient(
    settings.MONGO_URL,
    serverSelectionTimeoutMS=5000
)

db = client[settings.MONGO_DB]

users_collection = db["users"]
items_collection = db["items"]
notes_collection = db["notes"]

# New collections
organizations_collection = db["organizations"]
organization_members_collection = db["organization_members"]


organization_members_collection.create_index(
    [
        ("user_id", ASCENDING),
        ("organization_id", ASCENDING)
    ],
    unique=True
)

organization_members_collection.create_index(
    [("organization_id", ASCENDING)]
)
