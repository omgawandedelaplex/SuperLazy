from pymongo import MongoClient
from app.core.config import settings

client = MongoClient(
    settings.MONGO_URL,
    serverSelectionTimeoutMS=5000
)

db = client[settings.MONGO_DB]
users_collection = db["users"]
items_collection = db["items"]
notes_collection = db["notes"]

items_collection.create_index(
    [
        ("user_id", 1),
        ("type", 1),
        ("source_id", 1)
    ],
    unique=True
)