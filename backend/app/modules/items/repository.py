
from app.infrastructure.database.mongodb import (
    items_collection,
    notes_collection,
)


LIST_PROJECTION = {
    "transcript": 0,
    "raw_text": 0,
    "key_points": 0,
    "action_items": 0,
}


def find_items(query: dict, page: int, limit: int):
    return list(
        items_collection.find(query, LIST_PROJECTION)
        .sort("created_at", -1)
        .skip((page - 1) * limit)
        .limit(limit)
    )


def count_items(query: dict) -> int:
    return items_collection.count_documents(query)


def find_item(query: dict, projection: dict | None = None):
    return items_collection.find_one(query, projection)


def find_duplicate_item(query: dict):
    return items_collection.find_one(query, {"_id": 1})


def create_item(item: dict):
    return items_collection.insert_one(item)


def create_note(note: dict):
    return notes_collection.insert_one(note)


def find_note(query: dict):
    return notes_collection.find_one(query, {"content": 1})
def update_item(query: dict, update: dict):
    return items_collection.update_one(query, update)