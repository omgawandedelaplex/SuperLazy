import tempfile
from datetime import datetime, timezone
from pathlib import Path

from bson import ObjectId

from app.infrastructure.database.mongodb import items_collection
from app.modules.pdf.chunking import create_pdf_chunks
from app.modules.pdf.extraction import extract_pdf_pages
from app.modules.rag.embedding import generate_pdf_embeddings
from app.infrastructure.storage.r2 import download_pdf


def process_pdf(
    item_id: str | ObjectId,
    user_id: str | ObjectId,
    organization_id: str | ObjectId | None = None,
):
    mongo_item_id = item_id if isinstance(item_id, ObjectId) else ObjectId(item_id)
    mongo_user_id = user_id if isinstance(user_id, ObjectId) else ObjectId(user_id)
    mongo_organization_id = (
        organization_id
        if isinstance(organization_id, ObjectId)
        else ObjectId(organization_id)
        if organization_id is not None
        else None
    )

    try:
        item_query = {
            "_id": mongo_item_id,
            "organization_id": mongo_organization_id,
            "type": "pdf",
        }
        if mongo_organization_id is None:
            item_query["user_id"] = mongo_user_id

        item = items_collection.find_one(item_query)
        if not item:
            raise ValueError("PDF item not found")

        print("Step 1: Found PDF item in MongoDB")
        items_collection.update_one(
            {"_id": mongo_item_id},
            {"$set": {"status": "processing", "error": None}},
        )
        print("Step 2: Updated PDF status to processing")

        pdf_file = download_pdf(item["storage_key"])
        print("Step 3: Downloaded PDF from R2")

        with tempfile.NamedTemporaryFile(suffix=".pdf", delete=False) as temp_file:
            temp_file.write(pdf_file.read())
            temp_path = temp_file.name

        print("Step 4: Saved PDF temporarily")
        try:
            pages = extract_pdf_pages(temp_path)
        finally:
            Path(temp_path).unlink(missing_ok=True)

        print("Step 5: Extracted page-wise text")
        if not pages:
            raise ValueError("No extractable text found in PDF")

        chunks = create_pdf_chunks(pages)
        print("Step 6: Created PDF chunks")
        if not chunks:
            raise ValueError("No chunks generated from PDF")

        stored_count = generate_pdf_embeddings(
            chunks=chunks,
            item_id=str(mongo_item_id),
            user_id=str(mongo_user_id),
            organization_id=(
                str(mongo_organization_id)
                if mongo_organization_id is not None
                else None
            ),
        )
        print(f"Step 7: Generated and stored {stored_count} PDF chunks")

        now = datetime.now(timezone.utc)
        items_collection.update_one(
            {"_id": mongo_item_id},
            {
                "$set": {
                    "status": "done",
                    "error": None,
                    "processed_at": now,
                    "updated_at": now,
                }
            },
        )
        print("Step 8: Updated MongoDB status to done")

        return {
            "item_id": str(mongo_item_id),
            "pages_processed": len(pages),
            "chunks_created": len(chunks),
            "chunks_stored": stored_count,
            "status": "done",
        }

    except Exception as e:
        items_collection.update_one(
            {"_id": mongo_item_id},
            {
                "$set": {
                    "status": "failed",
                    "error": str(e),
                    "updated_at": datetime.now(timezone.utc),
                    "processed_at": datetime.now(timezone.utc),
                }
            },
        )
        print(f"PDF processing failed: {e}")
        raise


def process_pdf_item(item_id):
    item = items_collection.find_one({"_id": item_id})
    if not item:
        print(f"PDF item not found: {item_id}")
        return

    if item.get("type") != "pdf":
        print("Item is not a PDF")
        return

    process_pdf(
        item_id=item_id,
        user_id=item["user_id"],
        organization_id=item.get("organization_id"),
    )
