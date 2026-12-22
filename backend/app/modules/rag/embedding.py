from uuid import uuid4

from fastembed import SparseTextEmbedding
from langchain_huggingface import HuggingFaceEmbeddings
from qdrant_client.models import (
    FieldCondition,
    Filter,
    MatchValue,
    PointStruct,
    SparseVector,
)

from app.infrastructure.database.qdrant import HYBRID_COLLECTION_NAME, client

embeddings = HuggingFaceEmbeddings(model_name="sentence-transformers/all-MiniLM-L6-v2")
sparse_embeddings = SparseTextEmbedding(model_name="Qdrant/bm25")


def _existing_embeddings(item_id, user_id):
    existing = client.scroll(
        collection_name=HYBRID_COLLECTION_NAME,
        scroll_filter=Filter(
            must=[
                FieldCondition(
                    key="item_id",
                    match=MatchValue(value=str(item_id)),
                ),
                FieldCondition(
                    key="user_id",
                    match=MatchValue(value=str(user_id)),
                ),
            ]
        ),
        limit=1,
    )
    return bool(existing[0])


def _build_points(chunks, texts, item_id, user_id, organization_id, content_type):
    dense_vectors = embeddings.embed_documents(texts)
    sparse_vectors = list(sparse_embeddings.passage_embed(texts))
    if len(dense_vectors) != len(texts):
        raise RuntimeError("Dense embedding count does not match text count")

    if len(sparse_vectors) != len(texts):
        raise RuntimeError("Sparse embedding count does not match text count")
    organization_id = str(organization_id) if organization_id is not None else None

    points = []
    for chunk, text, dense_vector, sparse_vector in zip(
        chunks, texts, dense_vectors, sparse_vectors
    ):
        payload = {
            "text": text,
            "item_id": str(item_id),
            "user_id": str(user_id),
            "organization_id": organization_id,
            "content_type": content_type,
        }

        if isinstance(chunk, dict):
            for field in (
                "page_number",
                "start_time",
                "end_time",
                "chunk_index",
            ):
                if field in chunk:
                    payload[field] = chunk[field]

        points.append(
            PointStruct(
                id=str(uuid4()),
                vector={
                    "dense": dense_vector,
                    "sparse": SparseVector(
                        indices=sparse_vector.indices.tolist(),
                        values=sparse_vector.values.tolist(),
                    ),
                },
                payload=payload,
            )
        )

    return points


def generate_embeddings(chunks, item_id, user_id, organization_id=None):
    if not chunks:
        return 0

    if _existing_embeddings(item_id, user_id):
        print("Embeddings already exist. Skipping.")
        return 0

    texts = [chunk["text"] if isinstance(chunk, dict) else chunk for chunk in chunks]
    points = _build_points(
        chunks=chunks,
        texts=texts,
        item_id=item_id,
        user_id=user_id,
        organization_id=organization_id,
        content_type="text",
    )

    batch_size = 100
    for start in range(0, len(points), batch_size):
        batch = points[start : start + batch_size]
        client.upsert(
            collection_name=HYBRID_COLLECTION_NAME,
            points=batch,
            wait=True,
        )
        print(f"Successfully uploaded batch {start // batch_size + 1}")

    return len(points)


def generate_video_embeddings(
    chunks,
    item_id,
    user_id,
    organization_id=None,
):
    if not chunks:
        return 0

    if _existing_embeddings(item_id, user_id):
        print("Video embeddings already exist. Skipping.")
        return 0

    texts = [chunk["text"] for chunk in chunks]
    points = _build_points(
        chunks=chunks,
        texts=texts,
        item_id=item_id,
        user_id=user_id,
        organization_id=organization_id,
        content_type="video",
    )

    client.upsert(
        collection_name=HYBRID_COLLECTION_NAME,
        points=points,
        wait=True,
    )
    print(f"Stored {len(points)} hybrid video embeddings successfully!")
    return len(points)


def generate_pdf_embeddings(
    chunks,
    item_id,
    user_id,
    organization_id=None,
):
    if not chunks:
        return 0

    if _existing_embeddings(item_id, user_id):
        print("PDF embeddings already exist. Skipping.")
        return 0

    texts = [chunk["text"] for chunk in chunks]
    points = _build_points(
        chunks=chunks,
        texts=texts,
        item_id=item_id,
        user_id=user_id,
        organization_id=organization_id,
        content_type="pdf",
    )

    client.upsert(
        collection_name=HYBRID_COLLECTION_NAME,
        points=points,
        wait=True,
    )
    print(f"Stored {len(points)} hybrid PDF embeddings successfully!")
    return len(points)
