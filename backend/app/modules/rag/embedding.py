
from uuid import uuid4

from langchain_huggingface import HuggingFaceEmbeddings
from fastembed import SparseTextEmbedding

from qdrant_client.models import (
    PointStruct,
    Filter,
    FieldCondition,
    MatchValue,
    SparseVector
)

from app.db.qdrant import client, HYBRID_COLLECTION_NAME


# Dense embedding model
embeddings = HuggingFaceEmbeddings(
    model_name="sentence-transformers/all-MiniLM-L6-v2"
)

# Sparse embedding model (BM25)
sparse_embeddings = SparseTextEmbedding(
    model_name="Qdrant/bm25"
)


def generate_embeddings(chunks, item_id, user_id):

    if not chunks:
        return 0

    existing = client.scroll(
        collection_name=HYBRID_COLLECTION_NAME,
        scroll_filter=Filter(
            must=[
                FieldCondition(
                    key="item_id",
                    match=MatchValue(value=str(item_id))
                ),
                FieldCondition(
                    key="user_id",
                    match=MatchValue(value=str(user_id))
                )
            ]
        ),
        limit=1
    )

    if existing[0]:
        print("Embeddings already exist. Skipping.")
        return 0

    # Generate dense vectors
    dense_vectors = embeddings.embed_documents(chunks)

    # Generate sparse vectors
    sparse_vectors = list(sparse_embeddings.passage_embed(chunks))

    points = []

    for chunk, dense_vector, sparse_vector in zip(
        chunks, dense_vectors, sparse_vectors
    ):

        points.append(
            PointStruct(
                id=str(uuid4()),
                vector={
                    "dense": dense_vector,
                    "sparse": SparseVector(
                        indices=sparse_vector.indices.tolist(),
                        values=sparse_vector.values.tolist()
                    )
                },
                payload={
                    "text": chunk,
                    "item_id": str(item_id),
                    "user_id": str(user_id)
                }
            )
        )

    if not points:
        return 0

    print(f"Total points prepared: {len(points)}")

    batch_size = 100

    for i in range(0, len(points), batch_size):

        batch = points[i:i + batch_size]

        print(
            f"Starting Qdrant batch {i // batch_size + 1}, "
            f"size: {len(batch)}"
        )

        client.upsert(
            collection_name=HYBRID_COLLECTION_NAME,
            points=batch,
            wait=True
        )

        print(
            f"Successfully uploaded batch "
            f"{i // batch_size + 1}"
        )

    return len(points)


def generate_video_embeddings(chunks, item_id, user_id):

    if not chunks:
        return 0

    existing = client.scroll(
        collection_name=HYBRID_COLLECTION_NAME,
        scroll_filter=Filter(
            must=[
                FieldCondition(
                    key="item_id",
                    match=MatchValue(value=str(item_id))
                ),
                FieldCondition(
                    key="user_id",
                    match=MatchValue(value=str(user_id))
                )
            ]
        ),
        limit=1
    )

    if existing[0]:
        print("Video embeddings already exist. Skipping.")
        return 0

    texts = [chunk["text"] for chunk in chunks]

    # Generate dense vectors
    dense_vectors = embeddings.embed_documents(texts)

    # Generate sparse vectors
    sparse_vectors = list(sparse_embeddings.passage_embed(texts))

    points = []

    for chunk, dense_vector, sparse_vector in zip(
        chunks, dense_vectors, sparse_vectors
    ):

        points.append(
            PointStruct(
                id=str(uuid4()),
                vector={
                    "dense": dense_vector,
                    "sparse": SparseVector(
                        indices=sparse_vector.indices.tolist(),
                        values=sparse_vector.values.tolist()
                    )
                },
                payload={
                    "text": chunk["text"],
                    "item_id": str(item_id),
                    "user_id": str(user_id),
                    "content_type": "video",
                    "start_time": chunk["start_time"],
                    "end_time": chunk["end_time"],
                    "chunk_index": chunk["chunk_index"]
                }
            )
        )

    client.upsert(
        collection_name=HYBRID_COLLECTION_NAME,
        points=points
    )

    print(f"Stored {len(points)} hybrid video embeddings successfully!")

    return len(points)


def generate_pdf_embeddings(chunks, item_id, user_id):

    if not chunks:
        return 0

    existing = client.scroll(
        collection_name=HYBRID_COLLECTION_NAME,
        scroll_filter=Filter(
            must=[
                FieldCondition(
                    key="item_id",
                    match=MatchValue(value=str(item_id))
                ),
                FieldCondition(
                    key="user_id",
                    match=MatchValue(value=str(user_id))
                )
            ]
        ),
        limit=1
    )

    if existing[0]:
        print("PDF embeddings already exist. Skipping.")
        return 0

    texts = [chunk["text"] for chunk in chunks]

    # Generate dense vectors
    dense_vectors = embeddings.embed_documents(texts)

    # Generate sparse vectors
    sparse_vectors = list(sparse_embeddings.passage_embed(texts))

    points = []

    for chunk, dense_vector, sparse_vector in zip(
        chunks, dense_vectors, sparse_vectors
    ):

        points.append(
            PointStruct(
                id=str(uuid4()),
                vector={
                    "dense": dense_vector,
                    "sparse": SparseVector(
                        indices=sparse_vector.indices.tolist(),
                        values=sparse_vector.values.tolist()
                    )
                },
                payload={
                    "text": chunk["text"],
                    "item_id": str(item_id),
                    "user_id": str(user_id),
                    "content_type": "pdf",
                    "page_number": chunk["page_number"],
                    "chunk_index": chunk["chunk_index"]
                }
            )
        )

    client.upsert(
        collection_name=HYBRID_COLLECTION_NAME,
        points=points
    )

    print(f"Stored {len(points)} hybrid PDF embeddings successfully!")

    return len(points)
