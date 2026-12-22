from datetime import datetime, timezone, timedelta
from app.modules.rag.ingestion import process_video_embedding
from app.infrastructure.database.mongodb import items_collection
from app.modules.youtube.analyzer import analyze_youtube_transcript
from app.modules.youtube.transcript import get_title, get_transcript

FRIENDLY_ERRORS = {
    "TranscriptsDisabled": "This video has captions turned off",
    "NoTranscriptFound": "No English or Hindi captions found for this video",
    "VideoUnavailable": "This video is unavailable",
    "IpBlocked": "YouTube blocked the transcript request",
    "RequestBlocked": "YouTube blocked the transcript request",
    "TextTooShort": "The transcript is too short to analyze",
    "RateLimitError": "The AI service is busy, try again later",
    "AuthenticationError": "The AI service key is invalid",
}


def now():
    return datetime.now(timezone.utc)


def fail(item_id, message):
    current_time = now()

    items_collection.update_one(
        {"_id": item_id},
        {
            "$set": {
                "status": "failed",
                "error": message,
                "updated_at": current_time,
                "processed_at": current_time,
                "delete_at": current_time + timedelta(hours=24),
            },
            "$inc": {"retry_count": 1},
        },
    )


def process_youtube_item(item_id):
    try:
        item = items_collection.find_one({"_id": item_id})
        if not item:
            return

        if item["type"] != "youtube":
            fail(item_id, "Only YouTube links are supported for now")
            return

        video_id = item["source_id"]
        segments = get_transcript(video_id)
        text = " ".join(s["text"] for s in segments)
        result = analyze_youtube_transcript(text)

        last = segments[-1]
        fields = {
            "summary": result.summary,
            "key_points": result.key_points,
            "action_items": result.action_items,
            "tags": result.tags,
            "transcript": segments,
            "raw_text": text,
            "thumbnail": f"https://i.ytimg.com/vi/{video_id}/hqdefault.jpg",
            "duration_seconds": int(last["start"] + last["duration"]),
            "status": "done",
            "error": None,
            "updated_at": now(),
            "processed_at": now(),
        }
        title = get_title(video_id)
        if title:
            fields["title"] = title[:300]

        items_collection.update_one({"_id": item_id}, {"$set": fields})
        # Generate and store video embeddings
        process_video_embedding(
            transcript=segments,
            item_id=str(item["_id"]),
            user_id=str(item["user_id"]),
            organization_id=(
                str(item["organization_id"]) if item.get("organization_id") else None
            ),
        )

    except Exception as e:
        name = type(e).__name__
        fail(item_id, FRIENDLY_ERRORS.get(name, f"Processing failed ({name})"))
        raise