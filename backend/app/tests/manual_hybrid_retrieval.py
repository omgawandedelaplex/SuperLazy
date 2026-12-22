
"""Manual live-Qdrant diagnostic; intentionally excluded from pytest discovery."""

from app.modules.rag.embedding import embeddings
from app.modules.rag.sparse_embedding import sparse_embeddings

from app.infrastructure.database.qdrant import client, HYBRID_COLLECTION_NAME

from qdrant_client import models


# ==========================================
# CONFIGURATION
# ==========================================

QUESTION = "what is the philosophy of the SOCRATES"

USER_ID = "6afaf35812dd83ddcc2e247f"

DENSE_LIMIT = 10
SPARSE_LIMIT = 10
FINAL_LIMIT = 5

# ==========================================
# HELPER: PRINT SEARCH RESULTS
# ==========================================

def print_results(title, points):

    print("\n" + "=" * 80)
    print(title)
    print("=" * 80)

    if not points:
        print("No results found.")
        return

    for rank, point in enumerate(points, start=1):

        payload = point.payload or {}

        print(f"\nRank: {rank}")
        print(f"Point ID: {point.id}")
        print(f"Score: {point.score:.6f}")
        print(f"Item ID: {payload.get('item_id')}")
        print(f"User ID: {payload.get('user_id')}")
        print(f"Content Type: {payload.get('content_type')}")
        print(f"Page Number: {payload.get('page_number')}")
        print(f"Start Time: {payload.get('start_time')}")
        print(f"Chunk Index: {payload.get('chunk_index')}")

        print("\nText:")
        print(payload.get("text", "")[:500])

        print("-" * 80)


# ==========================================
# STEP 1: GENERATE DENSE QUERY EMBEDDING
# ==========================================

print("\nSTEP 1: GENERATING DENSE EMBEDDING")

print("Question:", QUESTION)

dense_vector = embeddings.embed_query(QUESTION)

print("Dense vector dimensions:", len(dense_vector))
print("Dense vector preview:", dense_vector[:10])


# ==========================================
# STEP 2: GENERATE SPARSE QUERY EMBEDDING
# ==========================================

print("\nSTEP 2: GENERATING SPARSE EMBEDDING")

sparse_result = list(
    sparse_embeddings.query_embed(QUESTION)
)[0]

sparse_vector = models.SparseVector(
    indices=sparse_result.indices.tolist(),
    values=sparse_result.values.tolist()
)

print("Sparse vector indices count:", len(sparse_vector.indices))
print("Sparse indices preview:", sparse_vector.indices[:20])
print("Sparse values preview:", sparse_vector.values[:20])


# ==========================================
# STEP 3: CREATE PERMISSION FILTER
# ==========================================

print("\nSTEP 3: CREATING USER PERMISSION FILTER")

access_filter = models.Filter(
    must=[
        models.FieldCondition(
            key="user_id",
            match=models.MatchValue(value=str(USER_ID))
        )
    ]
)

print("Collection:", HYBRID_COLLECTION_NAME)
print("User filter:", USER_ID)


# ==========================================
# STEP 4: DENSE SEARCH ONLY
# ==========================================

print("\nSTEP 4: RUNNING DENSE SEARCH")

dense_response = client.query_points(
    collection_name=HYBRID_COLLECTION_NAME,
    query=dense_vector,
    using="dense",
    query_filter=access_filter,
    limit=DENSE_LIMIT,
    with_payload=True
)

dense_points = dense_response.points

print("Dense results count:", len(dense_points))

print_results("DENSE SEARCH RESULTS", dense_points)


# ==========================================
# STEP 5: SPARSE SEARCH ONLY
# ==========================================

print("\nSTEP 5: RUNNING SPARSE SEARCH")

sparse_response = client.query_points(
    collection_name=HYBRID_COLLECTION_NAME,
    query=sparse_vector,
    using="sparse",
    query_filter=access_filter,
    limit=SPARSE_LIMIT,
    with_payload=True
)

sparse_points = sparse_response.points

print("Sparse results count:", len(sparse_points))

print_results("SPARSE SEARCH RESULTS", sparse_points)


# ==========================================
# STEP 6: HYBRID SEARCH WITH RRF
# ==========================================

print("\nSTEP 6: RUNNING HYBRID SEARCH WITH RRF")

hybrid_response = client.query_points(
    collection_name=HYBRID_COLLECTION_NAME,

    prefetch=[
        models.Prefetch(
            query=dense_vector,
            using="dense",
            filter=access_filter,
            limit=DENSE_LIMIT
        ),

        models.Prefetch(
            query=sparse_vector,
            using="sparse",
            filter=access_filter,
            limit=SPARSE_LIMIT
        )
    ],

    query=models.FusionQuery(
        fusion=models.Fusion.RRF
    ),

    query_filter=access_filter,

    limit=FINAL_LIMIT,
    with_payload=True
)

hybrid_points = hybrid_response.points

print("Hybrid results count:", len(hybrid_points))

print_results("FINAL HYBRID RESULTS (RRF)", hybrid_points)


# ==========================================
# STEP 7: COMPARE THE RESULTS
# ==========================================

print("\nSTEP 7: COMPARING ALL SEARCH RESULTS")

dense_ids = [str(point.id) for point in dense_points]
sparse_ids = [str(point.id) for point in sparse_points]
hybrid_ids = [str(point.id) for point in hybrid_points]

print("\nDense result IDs:")
print(dense_ids)

print("\nSparse result IDs:")
print(sparse_ids)

print("\nHybrid result IDs:")
print(hybrid_ids)

print("\nCommon IDs between dense and sparse:")
print(set(dense_ids).intersection(set(sparse_ids)))

print("\nFinal RRF ranking:")

for rank, point in enumerate(hybrid_points, start=1):

    payload = point.payload or {}

    print(
        f"Rank {rank} | "
        f"ID: {point.id} | "
        f"RRF Score: {point.score:.6f} | "
        f"Text: {payload.get('text', '')[:150]}"
    )


print("\n" + "=" * 80)
print("HYBRID RETRIEVAL DEBUGGING COMPLETED")
print("=" * 80)
