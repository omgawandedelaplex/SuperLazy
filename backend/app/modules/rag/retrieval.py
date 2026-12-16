
from app.modules.rag.embedding import embeddings
from app.db.qdrant import client, COLLECTION_NAME
from qdrant_client.models import Filter, FieldCondition, MatchValue


def search_chunks(question, user_id, limit=5):

    # 1. Convert the question into a vector
    question_vector = embeddings.embed_query(question)

    # 2. Search Qdrant with user-level filtering
    response = client.query_points(
        collection_name=COLLECTION_NAME,
        query=question_vector,
        query_filter=Filter(
            must=[
                FieldCondition(
                    key="user_id",
                    match=MatchValue(value=str(user_id))
                )
            ]
        ),
        limit=limit,
        with_payload=True
    )

    results = response.points

    chunks = []

    # 3. Extract text and metadata
    for result in results:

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
