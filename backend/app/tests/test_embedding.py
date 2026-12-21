from app.modules.rag.chunking import create_chunks


def test_create_chunks_preserves_transcript_timestamps():
    transcript = [
        {
            "text": "Today we are discussing productivity.",
            "start": 2.0,
            "duration": 3.5,
        },
        {
            "text": "Time management is an important skill.",
            "start": 5.5,
            "duration": 4.0,
        },
        {
            "text": "Planning your day can improve productivity.",
            "start": 9.5,
            "duration": 2.0,
        },
    ]

    chunks = create_chunks(transcript)

    assert len(chunks) == 1
    assert chunks[0]["start_time"] == 2.0
    assert chunks[0]["end_time"] == 11.5
    assert chunks[0]["chunk_index"] == 0


def test_create_chunks_supports_transcripts_without_timestamps():
    transcript = [
        {"text": "Today we are discussing productivity."},
        {"text": "Time management is an important skill."},
        {"text": "Planning your day can improve productivity."},
    ]

    chunks = create_chunks(transcript)

    assert len(chunks) == 1
    assert chunks[0]["text"] == " ".join(segment["text"] for segment in transcript)
    assert chunks[0]["start_time"] is None
    assert chunks[0]["end_time"] is None
    assert chunks[0]["chunk_index"] == 0
