"""Manual live-Qdrant generation diagnostic; not an automated unit test."""

from app.modules.rag.generation import ask_brain

answer = ask_brain(
    question="How can I improve my time management?",
    user_id="test_user_1"
)

print("\nAI Answer:")
print(answer)