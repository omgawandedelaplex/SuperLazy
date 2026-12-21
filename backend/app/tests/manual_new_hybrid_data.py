
"""Manual live-Qdrant diagnostic; intentionally excluded from pytest discovery."""

from app.modules.rag.retrieval import search_chunks

USER_ID = "6afaf35812dd83ddcc2e247f"

question = "scoretes philosophy is about what"

results = search_chunks(
    question=question,
    user_id=USER_ID,
    limit=5
)

print("\n========== HYBRID SEARCH RESULTS ==========\n")

for index, result in enumerate(results, start=1):
    print(f"\nResult {index}")
    print("Score:", result.get("score"))
    print("Content type:", result.get("content_type"))
    print("Item ID:", result.get("item_id"))
    print("Page:", result.get("page_number"))
    print("Timestamp:", result.get("start_time"))
    print("Text:", result.get("text"))
    print("-" * 70)
