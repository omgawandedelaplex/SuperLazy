
import math
from hashlib import sha256
from io import BytesIO
from datetime import datetime, timezone

from bson import ObjectId
from fastapi import HTTPException
from pymongo.errors import DuplicateKeyError

from app.core.permissions import require_organization_member
from app.infrastructure.storage.r2 import upload_pdf, delete_pdf
from app.infrastructure.messaging.publisher import (
    publish_youtube_job,
    publish_pdf_job,
)
from app.modules.items import repository
from app.modules.items.helper import detect_source, now
from app.modules.items.schema import ItemType, ItemStatus


def list_items(
    user_id,
    organization_id=None,
    item_type: ItemType | None = None,
    status: ItemStatus | None = None,
    tag: str | None = None,
    search: str | None = None,
    page: int = 1,
    limit: int = 10,
):
    query = {}

    if organization_id:
        query["organization_id"] = organization_id
    else:
        query["user_id"] = user_id
        query["organization_id"] = None

    if item_type:
        query["type"] = item_type.value

    if status:
        query["status"] = status.value

    if tag:
        query["tags"] = tag.strip().lower()

    if search:
        query["$text"] = {"$search": search}

    items = repository.find_items(query, page, limit)
    total = repository.count_items(query)

    total_pages = math.ceil(total / limit) if total else 0

    return {
        "items": items,
        "page": page,
        "limit": limit,
        "total": total,
        "total_pages": total_pages,
    }


def get_item(user_id, item_id: str, organization_id: str | None = None):
    if not ObjectId.is_valid(item_id):
        raise HTTPException(status_code=404, detail="Item not found")

    item_query = {"_id": ObjectId(item_id)}

    if organization_id is not None:
        require_organization_member(
            user_id=user_id,
            organization_id=organization_id,
        )
        item_query["organization_id"] = ObjectId(organization_id)

        note_query = {
            "item_id": ObjectId(item_id),
            "organization_id": ObjectId(organization_id),
        }
    else:
        item_query.update({
            "user_id": user_id,
            "organization_id": None,
        })

        note_query = {
            "item_id": ObjectId(item_id),
            "user_id": user_id,
            "organization_id": None,
        }

    item = repository.find_item(item_query, {"raw_text": 0})

    if not item:
        raise HTTPException(status_code=404, detail="Item not found")

    note = repository.find_note(note_query)
    item["note"] = note["content"] if note else None

    return item


async def create_item(
    body,
    current_user: dict,
    *,
    detect_source_func=detect_source,
    now_func=now,
):
    url = str(body.url)
    organization_id = body.organization_id

    if organization_id:
        require_organization_member(
            user_id=current_user["_id"],
            organization_id=organization_id,
        )

    item_type, source_id, host = detect_source_func(url)

    duplicate_query = (
        {
            "organization_id": ObjectId(organization_id),
            "type": item_type,
            "source_id": source_id,
        }
        if organization_id
        else {
            "user_id": current_user["_id"],
            "organization_id": None,
            "type": item_type,
            "source_id": source_id,
        }
    )

    item = {
        "user_id": current_user["_id"],
        "organization_id": (
            ObjectId(organization_id) if organization_id else None
        ),
        "type": item_type,
        "url": url,
        "source_id": source_id,
        "title": host,
        "thumbnail": None,
        "author": None,
        "duration_seconds": None,
        "status": ItemStatus.processing.value,
        "error": None,
        "retry_count": 0,
        "summary": None,
        "key_points": [],
        "action_items": [],
        "transcript": [],
        "raw_text": None,
        "tags": [],
        "collection_ids": [],
        "created_at": now_func(),
        "updated_at": now_func(),
        "processed_at": None,
    }

    try:
        result = repository.create_item(item)

    except DuplicateKeyError:
        existing = repository.find_duplicate_item(duplicate_query)

        raise HTTPException(
            status_code=409,
            detail={
                "message": "This item has already been saved in this workspace",
                "item_id": str(existing["_id"]) if existing else None,
            },
        )

    item["_id"] = result.inserted_id

    if body.note and body.note.strip():
        repository.create_note({
            "user_id": current_user["_id"],
            "item_id": result.inserted_id,
            "organization_id": (
                ObjectId(organization_id) if organization_id else None
            ),
            "title": None,
            "content": body.note.strip(),
            "created_at": now_func(),
            "updated_at": now_func(),
        })

    try:
        if item_type == ItemType.youtube.value:
            await publish_youtube_job(result.inserted_id)

        elif item_type == ItemType.article.value:
            raise HTTPException(
                status_code=501,
                detail="Article processing is not implemented yet.",
            )
    except HTTPException:
        raise

    except Exception as error:
        repository.update_item(
            {"_id": result.inserted_id},
            {
                "$set": {
                    "status": ItemStatus.failed.value,
                    "error": f"Failed to publish job: {error}",
                    "updated_at": now_func(),
                    "processed_at": now_func(),
                }
            },
        )

        raise HTTPException(
            status_code=503,
            detail="Unable to schedule item processing. Please try again.",
        )

    return item


async def upload_pdf_item(
    *,
    content: bytes,
    filename: str,
    note: str | None,
    organization_id: str | None,
    current_user: dict,
    now_func=now,
    upload_func=upload_pdf,
    delete_func=delete_pdf,
):
    if len(content) > 50 * 1024 * 1024:
        raise HTTPException(
            status_code=413,
            detail="PDF file exceeds the 50 MB size limit",
        )

    file_hash = sha256(content).hexdigest()
    user_id = current_user["_id"]

    if organization_id:
        require_organization_member(
            user_id=user_id,
            organization_id=organization_id,
        )

    duplicate_query = (
        {
            "organization_id": ObjectId(organization_id),
            "type": "pdf",
            "source_id": file_hash,
        }
        if organization_id
        else {
            "user_id": user_id,
            "organization_id": None,
            "type": "pdf",
            "source_id": file_hash,
        }
    )

    existing_item = repository.find_duplicate_item(duplicate_query)

    if existing_item:
        raise HTTPException(
            status_code=409,
            detail={
                "message": "This PDF has already been uploaded in this workspace",
                "item_id": str(existing_item["_id"]),
            },
        )

    item_id = ObjectId()

    if organization_id:
        object_key = f"organizations/{organization_id}/pdfs/{item_id}.pdf"
    else:
        object_key = f"users/{user_id}/pdfs/{item_id}.pdf"

    try:
        upload_func(BytesIO(content), object_key)

        item = {
            "_id": item_id,
            "user_id": user_id,
            "organization_id": (
                ObjectId(organization_id) if organization_id else None
            ),
            "type": "pdf",
            "url": None,
            "source_id": file_hash,
            "storage_key": object_key,
            "title": filename,
            "thumbnail": None,
            "author": None,
            "duration_seconds": None,
            "status": ItemStatus.processing.value,
            "error": None,
            "retry_count": 0,
            "summary": None,
            "key_points": [],
            "action_items": [],
            "transcript": [],
            "raw_text": None,
            "tags": [],
            "collection_ids": [],
            "created_at": now_func(),
            "updated_at": now_func(),
            "processed_at": None,
        }

        repository.create_item(item)

        if note and note.strip():
            repository.create_note({
                "user_id": user_id,
                "item_id": item_id,
                "organization_id": (
                    ObjectId(organization_id) if organization_id else None
                ),
                "title": None,
                "content": note.strip(),
                "created_at": now_func(),
                "updated_at": now_func(),
            })

        try:
            await publish_pdf_job(item_id)

        except Exception as error:
            repository.update_item(
                {"_id": item_id},
                {
                    "$set": {
                        "status": ItemStatus.failed.value,
                        "error": f"Failed to publish job: {error}",
                        "updated_at": now_func(),
                        "processed_at": now_func(),
                    }
                },
            )

            try:
                delete_func(object_key)
            except Exception as cleanup_error:
                print(f"R2 cleanup failed: {cleanup_error}")

            raise HTTPException(
                status_code=503,
                detail="Unable to schedule PDF processing. Please try again.",
            )

        return {
            "message": "PDF uploaded successfully",
            "item_id": str(item_id),
            "title": filename,
            "status": item["status"],
        }

    except DuplicateKeyError:
        delete_func(object_key)

        existing_item = repository.find_duplicate_item(duplicate_query)

        raise HTTPException(
            status_code=409,
            detail={
                "message": "This PDF has already been uploaded in this workspace",
                "item_id": str(existing_item["_id"]) if existing_item else None,
            },
        )

    except HTTPException:
        raise

    except Exception as error:
        try:
            delete_func(object_key)
        except Exception as cleanup_error:
            print(f"R2 cleanup failed: {cleanup_error}")

        print(f"PDF upload failed: {error}")

        raise HTTPException(
            status_code=500,
            detail="PDF upload failed",
        )
