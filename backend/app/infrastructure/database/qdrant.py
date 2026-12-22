
import os
from dotenv import load_dotenv
from qdrant_client import QdrantClient, models

load_dotenv()

QDRANT_URL = os.getenv("QDRANT_URL")

COLLECTION_NAME = "video_transcripts"
HYBRID_COLLECTION_NAME = "video_transcripts_hybrid"

if not QDRANT_URL:
    raise ValueError("QDRANT_URL is not configured")
client = QdrantClient(
    url=QDRANT_URL,
    timeout=120
)


def create_collection():

    if client.collection_exists(COLLECTION_NAME):
        print(f"Collection '{COLLECTION_NAME}' already exists")
        return

    client.create_collection(
        collection_name=COLLECTION_NAME,
        vectors_config=models.VectorParams(
            size=384,
            distance=models.Distance.COSINE
        )
    )

    print(f"Collection '{COLLECTION_NAME}' created successfully")


def create_hybrid_collection():

    if client.collection_exists(HYBRID_COLLECTION_NAME):
        print(f"Collection '{HYBRID_COLLECTION_NAME}' already exists")
        return

    client.create_collection(
        collection_name=HYBRID_COLLECTION_NAME,

        vectors_config={
            "dense": models.VectorParams(
                size=384,
                distance=models.Distance.COSINE
            )
        },

        sparse_vectors_config={
            "sparse": models.SparseVectorParams(
                modifier=models.Modifier.IDF
            )
        }
    )

    print(f"Hybrid collection '{HYBRID_COLLECTION_NAME}' created!")
