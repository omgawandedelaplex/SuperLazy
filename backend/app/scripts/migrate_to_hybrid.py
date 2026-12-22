
from fastembed import SparseTextEmbedding
from qdrant_client import models

from app.infrastructure.database.qdrant import (
    client,
    COLLECTION_NAME,
    HYBRID_COLLECTION_NAME
)

# Initialize BM25 model
sparse_model = SparseTextEmbedding(
    model_name="Qdrant/bm25"
)


def migrate_existing_chunks():

    offset = None
    migrated = 0
    batch_size = 64

    while True:

        points, next_offset = client.scroll(
            collection_name=COLLECTION_NAME,
            offset=offset,
            limit=batch_size,
            with_payload=True,
            with_vectors=True
        )

        if not points:
            break

        new_points = []

        for point in points:

            payload = point.payload or {}
            text = payload.get("text", "")

            if not text.strip():
                print(f"Skipping point {point.id}: empty text")
                continue

            # Existing dense vector
            dense_vector = point.vector

            # Handle named or unnamed dense vectors
            if isinstance(dense_vector, dict):
                dense_vector = dense_vector.get("dense")

            if dense_vector is None:
                print(f"Skipping point {point.id}: dense vector missing")
                continue

            # Generate sparse BM25 vector
            sparse_vector = list(
                sparse_model.passage_embed([text])
            )[0]

            new_points.append(
                models.PointStruct(
                    id=point.id,

                    vector={
                        "dense": dense_vector,
                        "sparse": models.SparseVector(
                            indices=sparse_vector.indices.tolist(),
                            values=sparse_vector.values.tolist()
                        )
                    },

                    payload=payload
                )
            )

        if new_points:

            client.upsert(
                collection_name=HYBRID_COLLECTION_NAME,
                points=new_points,
                wait=True
            )

            migrated += len(new_points)

        print(f"Migrated so far: {migrated}")

        if next_offset is None:
            break

        offset = next_offset

    print(f"\nMigration completed. Total migrated: {migrated}")


if __name__ == "__main__":
    migrate_existing_chunks()
