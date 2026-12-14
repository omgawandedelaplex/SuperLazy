from app.modules.rag.embedding import embeddings
from app.db.qdrant import client, COLLECTION_NAME
from qdrant_client.models import Filter, FieldCondition, MatchValue


def search_chunks(question, user_id):

    # Generate embedding for the question
    question_vector = embeddings.embed_query(question)

    # Search in Qdrant
    results = client.query_points(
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
        limit=5
    ).points

    # Return matching text chunks
    chunks = []

    for result in results:
        chunks.append({
            "text": result.payload["text"],
            "item_id": result.payload["item_id"],
            "score": result.score
        })

    return chunks