import asyncio
import hashlib
from datetime import datetime, timezone
from types import SimpleNamespace

import pytest
from fastapi import BackgroundTasks
from pydantic import ValidationError
from pymongo.errors import DuplicateKeyError

from app.modules.items.schema import ItemCreate, ItemStatus, ItemType
from app.modules.items import router as item


def test_detect_source_youtube():
    source_type, source_id, host = item.detect_source("https://www.youtube.com/watch?v=abc123")

    assert source_type == "youtube"
    assert source_id == "abc123"
    assert host == "youtube.com"


def test_detect_source_youtu_be():
    source_type, source_id, host = item.detect_source("https://youtu.be/abc123")

    assert (source_type, source_id, host) == ("youtube", "abc123", "youtu.be")


def test_detect_source_youtube_live():
    source_type, source_id, host = item.detect_source("https://youtube.com/live/abc123")

    assert (source_type, source_id, host) == ("youtube", "abc123", "youtube.com")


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
    queries = []
    monkeypatch.setattr(
        item.items_collection,
        "count_documents",
        lambda query: queries.append(query) or 1,
    )
    monkeypatch.setattr(
        item.items_collection,
        "find",
        lambda query, projection: queries.append(query) or cursor,
    )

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

    assert result == {
        "items": [],
        "page": 2,
        "limit": 5,
        "total": 1,
        "total_pages": 1,
    }
    assert queries[0] == {
        "user_id": "user-id",
        "organization_id": None,
        "type": "youtube",
        "status": "done",
        "tags": "python",
        "$text": {"$search": "fastapi"},
    }
    assert queries[1] == queries[0]


def test_get_organization_items_checks_membership_and_does_not_filter_uploader(
    monkeypatch,
):
    class Cursor:
        def sort(self, *args):
            return self

        def skip(self, *args):
            return self

        def limit(self, *args):
            return self

        def __iter__(self):
            return iter([])

    organization_id = "507f1f77bcf86cd799439011"
    user_id = "507f191e810c19729de860ea"
    queries = []
    membership_checks = []
    monkeypatch.setattr(
        item,
        "require_organization_member",
        lambda **kwargs: membership_checks.append(kwargs),
    )
    monkeypatch.setattr(
        item.items_collection,
        "count_documents",
        lambda query: queries.append(query) or 0,
    )
    monkeypatch.setattr(
        item.items_collection,
        "find",
        lambda query, projection: queries.append(query) or Cursor(),
    )

    result = asyncio.run(
        item.get_items(
            organization_id=organization_id,
            item_type=None,
            status=None,
            tag=None,
            q=None,
            page=1,
            limit=20,
            current_user={"_id": user_id},
        )
    )

    assert result["total"] == 0
    assert membership_checks == [
        {
            "user_id": user_id,
            "organization_id": organization_id,
        }
    ]
    assert queries[0] == {"organization_id": item.ObjectId(organization_id)}
    assert queries[1] == queries[0]


def test_get_item_includes_transcript_without_raw_text(monkeypatch):
    item_id = "507f1f77bcf86cd799439011"
    transcript = [{"text": "Hello", "start": 0.0, "duration": 1.5}]
    projections = []

    def find_one(query, projection):
        projections.append(projection)
        return {"_id": item_id, "transcript": transcript}

    monkeypatch.setattr(item.items_collection, "find_one", find_one)
    monkeypatch.setattr(
        item.notes_collection,
        "find_one",
        lambda query, projection: {"content": "My note"},
    )

    result = asyncio.run(
        item.get_item(item_id, {"_id": "user-id"})
    )

    assert projections == [{"raw_text": 0}]
    assert result["transcript"] == transcript
    assert result["note"] == "My note"


def test_create_item_success(monkeypatch):
    fixed = datetime(2026, 1, 1, tzinfo=timezone.utc)
    inserted_items = []
    inserted_notes = []

    monkeypatch.setattr(item, "now", lambda: fixed)
    monkeypatch.setattr(item.items_collection, "insert_one", lambda data: inserted_items.append(data) or SimpleNamespace(inserted_id="item-id"))
    monkeypatch.setattr(item.notes_collection, "insert_one", lambda data: inserted_notes.append(data))

    body = ItemCreate(url="https://example.com/post", note="  remember this  ")
    result = asyncio.run(
        item.create_item(body, BackgroundTasks(), {"_id": "user-id"})
    )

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
                BackgroundTasks(),
                {"_id": "user-id"},
            )
        )

    assert exc.value.status_code == 409
    assert exc.value.detail["item_id"] == "existing-item"


def test_item_create_rejects_invalid_url():
    with pytest.raises(ValidationError):
        ItemCreate(url="not-a-url")
