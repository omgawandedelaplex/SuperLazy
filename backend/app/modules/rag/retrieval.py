from bson import ObjectId
from fastapi import HTTPException
from qdrant_client import models

from app.core.permissions import require_organization_member
from app.infrastructure.database.qdrant import HYBRID_COLLECTION_NAME, client
from app.modules.rag.embedding import embeddings, sparse_embeddings


def _build_access_filter(user_id, organization_id):
    if organization_id is not None:
        if not ObjectId.is_valid(str(user_id)):
            raise HTTPException(status_code=400, detail="Invalid user ID")

        user_object_id = (
            user_id if isinstance(user_id, ObjectId) else ObjectId(str(user_id))
        )
        require_organization_member(
            user_id=user_object_id,
            organization_id=str(organization_id),
        )

        return models.Filter(
            must=[
                models.FieldCondition(
                    key="organization_id",
                    match=models.MatchValue(value=str(organization_id)),
                )
            ]
        )

    return models.Filter(
        must=[
            models.FieldCondition(
                key="user_id",
                match=models.MatchValue(value=str(user_id)),
            )
        ],
        should=[
            models.IsNullCondition(
                is_null=models.PayloadField(key="organization_id")
            ),
            models.IsEmptyCondition(
                is_empty=models.PayloadField(key="organization_id")
            ),
        ],
    )


def search_chunks(
    question,
    user_id,
    organization_id=None,
    limit=5,
):
    access_filter = _build_access_filter(user_id, organization_id)

    dense_vector = embeddings.embed_query(question)
    sparse_result = next(iter(sparse_embeddings.query_embed(question)), None)
    if sparse_result is None:
        raise RuntimeError("Sparse query embedding returned no vector")

    sparse_vector = models.SparseVector(
        indices=sparse_result.indices.tolist(),
        values=sparse_result.values.tolist(),
    )

    candidate_limit = max(limit * 4, 20)
    response = client.query_points(
        collection_name=HYBRID_COLLECTION_NAME,
        prefetch=[
            models.Prefetch(
                query=dense_vector,
                using="dense",
                filter=access_filter,
                limit=candidate_limit,
            ),
            models.Prefetch(
                query=sparse_vector,
                using="sparse",
                filter=access_filter,
                limit=candidate_limit,
            ),
        ],
        query=models.FusionQuery(fusion=models.Fusion.RRF),
        query_filter=access_filter,
        limit=limit,
        with_payload=True,
    )

    chunks = []
    for result in response.points:
        payload = result.payload or {}
        text = payload.get("text", "")
        if not text or not text.strip():
            continue

        chunks.append(
            {
                "text": text,
                "item_id": payload.get("item_id"),
                "user_id": payload.get("user_id"),
                "organization_id": payload.get("organization_id"),
                "content_type": payload.get("content_type", "youtube"),
                "page_number": payload.get("page_number"),
                "start_time": payload.get("start_time"),
                "end_time": payload.get("end_time"),
                "chunk_index": payload.get("chunk_index"),
                "score": result.score,
            }
        )

    return chunks
