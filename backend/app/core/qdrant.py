from qdrant_client import QdrantClient, models
import os

QDRANT_URL = "http://localhost:6333"

COLLECTION_NAME = "video_transcripts"


QDRANT_URL = os.getenv("QDRANT_URL")

if not QDRANT_URL:
    raise ValueError("QDRANT_URL is not configured")

client = QdrantClient(url=QDRANT_URL)


def create_collection():
    collections = client.get_collections().collections

    collection_exists = any(
        collection.name == COLLECTION_NAME for collection in collections
    )

    if not collection_exists:
        client.create_collection(
            collection_name=COLLECTION_NAME,
            vectors_config=models.VectorParams(
                size=384, distance=models.Distance.COSINE
            ),
        )
