from langchain_huggingface import HuggingFaceEmbeddings
from qdrant_client.models import PointStruct, Filter, FieldCondition, MatchValue
from app.db.qdrant import client, COLLECTION_NAME
from uuid import uuid4


embeddings = HuggingFaceEmbeddings(
    model_name="sentence-transformers/all-MiniLM-L6-v2"
)


def generate_embeddings(chunks, item_id, user_id):

    existing = client.scroll(
        collection_name=COLLECTION_NAME,
        scroll_filter=Filter(
            must=[
                FieldCondition(
                    key="item_id",
                    match=MatchValue(value=str(item_id))
                )
            ]
        ),
        limit=1
    )

    if existing[0]:
        print("Embeddings already exist. Skipping.")
        return

    
    vectors = embeddings.embed_documents(chunks)

   
    points = []

    for chunk, vector in zip(chunks, vectors):

        points.append(
            PointStruct(
                id=str(uuid4()),
                vector=vector,
                payload={
                    "text": chunk,
                    "item_id": str(item_id),
                    "user_id": str(user_id)
                }
            )
        )

    client.upsert(
        collection_name=COLLECTION_NAME,
        points=points
    )

    print("Embeddings generated and stored successfully!")