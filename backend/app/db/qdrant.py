
import os
from dotenv import load_dotenv
from qdrant_client import QdrantClient, models

load_dotenv()

QDRANT_URL = os.getenv("QDRANT_URL")

COLLECTION_NAME = "video_transcripts"

if not QDRANT_URL:
    raise ValueError("QDRANT_URL is not configured")

# Connect to Qdrant
client = QdrantClient(url=QDRANT_URL)


def create_collection():

    # Check whether collection already exists
    if client.collection_exists(COLLECTION_NAME):
        print(f"Collection '{COLLECTION_NAME}' already exists")
        return

    # Create collection
    client.create_collection(
        collection_name=COLLECTION_NAME,
        vectors_config=models.VectorParams(
            size=384,
            distance=models.Distance.COSINE
        )
    )

    print(f"Collection '{COLLECTION_NAME}' created successfully")
