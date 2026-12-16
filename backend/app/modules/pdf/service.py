
import tempfile
import uuid
from pathlib import Path
from datetime import datetime, timezone

from bson import ObjectId
from qdrant_client.models import PointStruct

from app.db.mongodb import items_collection
from app.db.qdrant import client, COLLECTION_NAME
from app.storage.r2 import download_pdf

from app.modules.pdf.processor import extract_pdf_pages
from app.modules.pdf.pdf_chunking import create_pdf_chunks
from app.modules.rag.embedding import embeddings


def process_pdf(item_id: str, user_id: str):

    try:
        # 1. Find PDF item in MongoDB
        mongo_item_id = (
            item_id if isinstance(item_id, ObjectId)
            else ObjectId(item_id)
        )

        item = items_collection.find_one({
            "_id": mongo_item_id,
            "user_id": user_id,
            "type": "pdf"
        })

        if not item:
            raise ValueError("PDF item not found")

        print("Step 1: Found PDF item in MongoDB")

        # 2. Update status
        items_collection.update_one(
            {"_id": mongo_item_id},
            {"$set": {
                "status": "processing",
                "error": None
            }}
        )

        print("Step 2: Updated PDF status to processing")

        # 3. Download PDF from R2
        pdf_file = download_pdf(item["storage_key"])

        print("Step 3: Downloaded PDF from R2")

        # 4. Save temporarily and close file
        with tempfile.NamedTemporaryFile(
            suffix=".pdf",
            delete=False
        ) as temp_file:

            temp_file.write(pdf_file.read())
            temp_path = temp_file.name

        print("Step 4: Saved PDF temporarily")

        try:
            # 5. Extract page-wise text
            pages = extract_pdf_pages(temp_path)

        finally:
            Path(temp_path).unlink(missing_ok=True)

        print("Step 5: Extracted page-wise text")

        if not pages:
            raise ValueError("No extractable text found in PDF")

        # 6. Create chunks
        chunks = create_pdf_chunks(pages)

        print("Step 6: Created PDF chunks")

        if not chunks:
            raise ValueError("No chunks generated from PDF")

        # 7. Generate embeddings
        texts = [chunk["text"] for chunk in chunks]

        vectors = embeddings.embed_documents(texts)

        print("Step 7: Generated embeddings")

        # 8. Prepare Qdrant points
        points = []

        for index, (chunk, vector) in enumerate(zip(chunks, vectors)):

            point_id = str(
                uuid.uuid5(
                    uuid.NAMESPACE_DNS,
                    f"{item_id}_{index}"
                )
            )

            points.append(
                PointStruct(
                    id=point_id,
                    vector=vector,
                    payload={
                        "text": chunk["text"],
                        "item_id": str(item_id),
                        "user_id": str(user_id),
                        "title": item.get("title", ""),
                        "content_type": "pdf",
                        "page_number": chunk["page_number"],
                        "chunk_index": chunk.get("chunk_index", index)
                    }
                )
            )

        print("Step 8: Prepared Qdrant points")

        # 9. Store vectors in Qdrant
        client.upsert(
            collection_name=COLLECTION_NAME,
            points=points
        )

        print("Step 9: Stored vectors in Qdrant")

        # 10. Update MongoDB status
        items_collection.update_one(
            {"_id": mongo_item_id},
            {"$set": {
                "status": "done",
                "error": None,
                "processed_at": datetime.now(timezone.utc),
                "updated_at": datetime.now(timezone.utc)
            }}
        )

        print("Step 10: Updated MongoDB status to done")

        return {
            "item_id": str(item_id),
            "pages_processed": len(pages),
            "chunks_created": len(chunks),
            "status": "done"
        }

    except Exception as e:

        mongo_item_id = (
            item_id if isinstance(item_id, ObjectId)
            else ObjectId(item_id)
        )

        items_collection.update_one(
            {"_id": mongo_item_id},
            {"$set": {
                "status": "failed",
                "error": str(e),
                "updated_at": datetime.now(timezone.utc),
                "processed_at": datetime.now(timezone.utc)
            }}
        )

        print(f"PDF processing failed: {e}")

        raise


def process_pdf_item(item_id):

    item = items_collection.find_one({
        "_id": item_id
    })

    if not item:
        print(f"PDF item not found: {item_id}")
        return

    if item.get("type") != "pdf":
        print("Item is not a PDF")
        return

    process_pdf(
        item_id=item_id,
        user_id=item["user_id"]
    )
