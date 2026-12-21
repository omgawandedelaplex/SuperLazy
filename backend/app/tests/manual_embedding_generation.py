"""Manually generate and store test embeddings in Qdrant."""

from app.modules.rag.chunking import create_chunks
from app.modules.rag.embedding import generate_embeddings


def main():
    transcript = [
        {"text": "Today we are discussing productivity."},
        {"text": "Time management is an important skill."},
        {"text": "Planning your day can improve productivity."},
    ]

    chunks = create_chunks(transcript)
    generate_embeddings(
        chunks=chunks,
        item_id="test_video_1",
        user_id="test_user_1",
    )


if __name__ == "__main__":
    main()
