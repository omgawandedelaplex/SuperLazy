import asyncio
import hashlib
from datetime import datetime, timezone
from types import SimpleNamespace

import pytest
from pydantic import ValidationError
from pymongo.errors import DuplicateKeyError

from app.models.item_model import ItemCreate, ItemStatus, ItemType
from app.routers import item


def test_detect_source_youtube():
    source_type, source_id, host = item.detect_source("https://www.youtube.com/watch?v=abc123")

    assert source_type == "youtube"
    assert source_id == "abc123"
    assert host == "youtube.com"


def test_detect_source_youtu_be():
    source_type, source_id, host = item.detect_source("https://youtu.be/abc123")

    assert (source_type, source_id, host) == ("youtube", "abc123", "youtu.be")


def test_detect_source_article():
    url = "https://example.com/article/"
    source_type, source_id, host = item.detect_source(url)
    clean = "example.com/article"

    assert source_type == "article"
    assert source_id == hashlib.sha256(clean.encode()).hexdigest()
    assert host == "example.com"


def test_now_uses_utc():
    value = item.now()

    assert value.tzinfo == timezone.utc


def test_get_items_filters_and_paginates(monkeypatch):
    class Cursor:
        def sort(self, *args):
            return self

        def skip(self, *args):
            return self

        def limit(self, *args):
            return self

        def __iter__(self):
            return iter([])

    cursor = Cursor()
    monkeypatch.setattr(item.items_collection, "find", lambda query, projection: cursor)

    result = asyncio.run(
        item.get_items(
            item_type=ItemType.youtube,
            status=ItemStatus.done,
            tag="  Python  ",
            q="fastapi",
            page=2,
            limit=5,
            current_user={"_id": "user-id"},
        )
    )

    assert result == []


def test_create_item_success(monkeypatch):
    fixed = datetime(2026, 1, 1, tzinfo=timezone.utc)
    inserted_items = []
    inserted_notes = []

    monkeypatch.setattr(item, "now", lambda: fixed)
    monkeypatch.setattr(item.items_collection, "insert_one", lambda data: inserted_items.append(data) or SimpleNamespace(inserted_id="item-id"))
    monkeypatch.setattr(item.notes_collection, "insert_one", lambda data: inserted_notes.append(data))

    body = ItemCreate(url="https://example.com/post", note="  remember this  ")
    result = asyncio.run(item.create_item(body, {"_id": "user-id"}))

    assert result["_id"] == "item-id"
    assert result["source_id"] == hashlib.sha256(b"example.com/post").hexdigest()
    assert result["status"] == "processing"
    assert inserted_notes[0]["content"] == "remember this"


def test_create_item_rejects_duplicate(monkeypatch):
    monkeypatch.setattr(
        item.items_collection,
        "insert_one",
        lambda data: (_ for _ in ()).throw(DuplicateKeyError("duplicate key")),
    )
    monkeypatch.setattr(
        item.items_collection,
        "find_one",
        lambda query, projection: {"_id": "existing-item"},
    )

    with pytest.raises(item.HTTPException) as exc:
        asyncio.run(
            item.create_item(
                ItemCreate(url="https://youtu.be/duplicate"),
                {"_id": "user-id"},
            )
        )

    assert exc.value.status_code == 409
    assert exc.value.detail["item_id"] == "existing-item"


def test_item_create_rejects_invalid_url():
    with pytest.raises(ValidationError):
        ItemCreate(url="not-a-url")
