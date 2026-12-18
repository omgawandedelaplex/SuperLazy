
from app.modules.rag.embedding import embeddings
from app.modules.rag.sparse_embedding import sparse_embeddings

from app.db.qdrant import client, HYBRID_COLLECTION_NAME

from qdrant_client import models


def search_chunks(question, user_id, limit=5):

    
    dense_vector = embeddings.embed_query(question)

    sparse_result = list(
        sparse_embeddings.query_embed(question)
    )[0]

    sparse_vector = models.SparseVector(
        indices=sparse_result.indices.tolist(),
        values=sparse_result.values.tolist()
    )


    access_filter = models.Filter(
        must=[
            models.FieldCondition(
                key="user_id",
                match=models.MatchValue(value=str(user_id))
            )
        ]
    )

    candidate_limit = max(limit * 4, 20)

    response = client.query_points(
        collection_name=HYBRID_COLLECTION_NAME,

        prefetch=[
            models.Prefetch(
                query=dense_vector,
                using="dense",
                filter=access_filter,
                limit=candidate_limit
            ),

            models.Prefetch(
                query=sparse_vector,
                using="sparse",
                filter=access_filter,
                limit=candidate_limit
            )
        ],

        query=models.FusionQuery(
            fusion=models.Fusion.RRF
        ),

        query_filter=access_filter,

        limit=limit,
        with_payload=True
    )

    chunks = []

    for result in response.points:

        payload = result.payload or {}
        text = payload.get("text", "")

        if not text.strip():
            continue

        chunks.append({
            "text": text,
            "item_id": payload.get("item_id"),
            "user_id": payload.get("user_id"),
            "content_type": payload.get("content_type", "youtube"),
            "page_number": payload.get("page_number"),
            "start_time": payload.get("start_time"),
            "end_time": payload.get("end_time"),
            "chunk_index": payload.get("chunk_index"),
            "score": result.score
        })

    return chunks
