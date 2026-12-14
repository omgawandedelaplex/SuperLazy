from app.modules.rag.chunking import create_chunks
from app.modules.rag.embedding import generate_embeddings


def process_video_embedding(transcript, item_id, user_id):

    # Create chunks
    chunks = create_chunks(transcript)

    if not chunks:
        print("No chunks found")
        return

    # Generate and store embeddings
    generate_embeddings(
        chunks=chunks,
        item_id=item_id,
        user_id=user_id
    )

    print("Video embedding process completed")