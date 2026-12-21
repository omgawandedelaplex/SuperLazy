from app.modules.rag.chunking import create_chunks
from app.modules.rag.embedding import generate_video_embeddings
def process_video_embedding(
    transcript,
    item_id,
    user_id,
    organization_id=None,
):
    chunks = create_chunks(transcript)

    for chunk in chunks:
        print(chunk)

    if not chunks:
        print("No chunks found")
        return

    generate_video_embeddings(
        chunks=chunks,
        item_id=item_id,
        user_id=user_id,
        organization_id=organization_id,
    )

    print("Video embedding process completed")
