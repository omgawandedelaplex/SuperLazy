import hashlib
from datetime import datetime, timezone
from urllib.parse import parse_qs, urlparse
from math import ceil
from bson import ObjectId
from fastapi import (
    UploadFile,
    File,
    Form,
    APIRouter,
    BackgroundTasks,
    Depends,
    HTTPException,
    Query,
)
from pymongo.errors import DuplicateKeyError
import os
import tempfile
from pathlib import Path
from uuid import uuid4
from app.db.mongodb import items_collection, notes_collection
from app.core.dependencies import get_current_user
from app.modules.items.schema import (
    ItemCreate,
    ItemDetailOut,
    ItemListOut,
    ItemStatus,
    ItemType,
    ItemPageOut,
)
from app.modules.youtube.processor import process_item
from app.storage.r2 import upload_pdf
from app.modules.pdf.processor import extract_pdf_pages
from io import BytesIO
from app.storage.r2 import upload_pdf, delete_pdf
from app.modules.pdf.service import process_pdf_item
router = APIRouter()
LIST_PROJECTION = {"transcript": 0, "raw_text": 0, "key_points": 0, "action_items": 0}


def now():
    return datetime.now(timezone.utc)


def detect_source(url: str) -> tuple[str, str, str]:
    u = urlparse(url)
    host = u.netloc.lower().removeprefix("www.").removeprefix("m.")
    video_id = None

    if host == "youtu.be":
        video_id = u.path.lstrip("/") or None
    elif host in ("youtube.com", "music.youtube.com"):
        if u.path == "/watch":
            video_id = parse_qs(u.query).get("v", [None])[0]
        else:
            parts = u.path.split("/")
            if len(parts) > 2 and parts[1] in ("shorts", "embed", "live"):
                video_id = parts[2] or None

    if video_id:
        return "youtube", video_id, host

    clean = f"{host}{u.path.rstrip('/')}"
    return "article", hashlib.sha256(clean.encode()).hexdigest(), host


@router.get(
    "/items",
    response_model=ItemPageOut,
    response_model_by_alias=False,
)
async def get_items(
    item_type: ItemType | None = Query(None, alias="type"),
    status: ItemStatus | None = None,
    tag: str | None = None,
    q: str | None = None,
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    current_user: dict = Depends(get_current_user),
):
    query: dict = {"user_id": current_user["_id"]}

    # Apply filters
    if item_type:
        query["type"] = item_type.value

    if status:
        query["status"] = status.value

    if tag:
        query["tags"] = tag.strip().lower()

    if q:
        query["$text"] = {"$search": q}

    total = items_collection.count_documents(query)

    total_pages = ceil(total / limit) if total > 0 else 0

    cursor = (
        items_collection.find(query, LIST_PROJECTION)
        .sort("created_at", -1)
        .skip((page - 1) * limit)
        .limit(limit)
    )

    items = list(cursor)

    return {
        "items": items,
        "page": page,
        "limit": limit,
        "total": total,
        "total_pages": total_pages,
    }


@router.get(
    "/items/{item_id}", response_model=ItemDetailOut, response_model_by_alias=False
)
async def get_item(item_id: str, current_user: dict = Depends(get_current_user)):
    if not ObjectId.is_valid(item_id):
        raise HTTPException(status_code=404, detail="Item not found")

    item = items_collection.find_one(
        {"_id": ObjectId(item_id), "user_id": current_user["_id"]},
        {"raw_text": 0},
    )
    if not item:
        raise HTTPException(status_code=404, detail="Item not found")
    note = notes_collection.find_one(
        {"item_id": ObjectId(item_id), "user_id": current_user["_id"]},
        {"content": 1},
    )
    item["note"] = note["content"] if note else None
    return item


@router.post(
    "/items", status_code=202, response_model=ItemListOut, response_model_by_alias=False
)
async def create_item(
    body: ItemCreate,
    background_tasks: BackgroundTasks,
    current_user: dict = Depends(get_current_user),
):
    url = str(body.url)
    item_type, source_id, host = detect_source(url)

    item = {
        "user_id": current_user["_id"],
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
        "created_at": now(),
        "updated_at": now(),
        "processed_at": None,
    }

    try:
        result = items_collection.insert_one(item)

    except DuplicateKeyError:
        existing = items_collection.find_one(
            {
                "user_id": current_user["_id"],
                "type": item_type,
                "source_id": source_id,
            },
            {"_id": 1},
        )

        raise HTTPException(
            status_code=409,
            detail={
                "message": "This video has already been saved",
                "item_id": str(existing["_id"]) if existing else None,
            },
        )

    item["_id"] = result.inserted_id

    if body.note and body.note.strip():
        notes_collection.insert_one(
            {
                "user_id": current_user["_id"],
                "item_id": result.inserted_id,
                "title": None,
                "content": body.note.strip(),
                "created_at": now(),
                "updated_at": now(),
            }
        )

    # Runs after the 202 response is sent, so the user never waits for the LLM.
    background_tasks.add_task(process_item, result.inserted_id)
    return item


@router.post("/items/upload", status_code=202)
async def upload_pdf_item(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    note: str | None = Form(None),
    current_user: dict = Depends(get_current_user),
):
    # 1. Validate extension
    if not file.filename or Path(file.filename).suffix.lower() != ".pdf":
        raise HTTPException(
            status_code=400,
            detail="Only PDF files are allowed"
        )

    # 2. Validate content type
    if file.content_type != "application/pdf":
        raise HTTPException(
            status_code=400,
            detail="Invalid file type"
        )

    # 3. Read file
    content = await file.read()

    if not content:
        raise HTTPException(
            status_code=400,
            detail="Uploaded PDF is empty"
        )

    # 4. Validate PDF signature
    if not content.startswith(b"%PDF-"):
        raise HTTPException(
            status_code=400,
            detail="Invalid PDF file"
        )

    # 5. Generate SHA-256 hash
    file_hash = hashlib.sha256(content).hexdigest()

    user_id = current_user["_id"]

    # 6. Check duplicate
    existing_item = items_collection.find_one({
        "user_id": user_id,
        "type": "pdf",
        "source_id": file_hash
    })

    if existing_item:
        raise HTTPException(
            status_code=409,
            detail={
                "message": "This PDF has already been uploaded",
                "item_id": str(existing_item["_id"])
            }
        )

    # 7. Generate item ID and R2 storage key
    item_id = ObjectId()

    object_key = f"users/{user_id}/pdfs/{item_id}.pdf"

    # 8. Upload PDF to R2
    try:
        upload_pdf(
            BytesIO(content),
            object_key
        )

        # 9. Prepare MongoDB document
        item = {
            "_id": item_id,
            "user_id": user_id,
            "type": "pdf",
            "url": None,
            "source_id": file_hash,
            "storage_key": object_key,
            "title": file.filename,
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
            "created_at": now(),
            "updated_at": now(),
            "processed_at": None,
        }

        # 10. Insert into MongoDB
        result = items_collection.insert_one(item)

        background_tasks.add_task(
            process_pdf_item,
            result.inserted_id
        )
        # 11. Save optional note
        if note and note.strip():
            notes_collection.insert_one({
                "user_id": user_id,
                "item_id": item_id,
                "title": None,
                "content": note.strip(),
                "created_at": now(),
                "updated_at": now(),
            })

        return {
            "message": "PDF uploaded successfully",
            "item_id": str(item_id),
            "title": file.filename,
            "status": item["status"]
        }

    except DuplicateKeyError:
        # Another request may have inserted the same PDF meanwhile
        delete_pdf(object_key)

        existing_item = items_collection.find_one({
            "user_id": user_id,
            "type": "pdf",
            "source_id": file_hash
        })

        raise HTTPException(
            status_code=409,
            detail={
                "message": "This PDF has already been uploaded",
                "item_id": str(existing_item["_id"]) if existing_item else None
            }
        )

    except Exception as e:
        # Clean up R2 if MongoDB insertion or another operation fails
        try:
            delete_pdf(object_key)
        except Exception as cleanup_error:
            print(f"R2 cleanup failed: {cleanup_error}")

        print(f"PDF upload failed: {e}")

        raise HTTPException(
            status_code=500,
            detail="PDF upload failed"
        )