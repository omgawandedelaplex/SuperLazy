
import json
import logging
import urllib.parse
import urllib.request

from youtube_transcript_api import YouTubeTranscriptApi

logger = logging.getLogger(__name__)


def get_transcript(video_id):
    try:
        logger.info("Fetching YouTube transcript: %s", video_id)

        fetched = YouTubeTranscriptApi().fetch(
            video_id,
            languages=["en", "hi"]
        )

        transcript = [
            {
                "text": s.text,
                "start": s.start,
                "duration": s.duration
            }
            for s in fetched
        ]

        logger.info(
            "Transcript fetched successfully. Segments: %s",
            len(transcript)
        )

        return transcript

    except Exception:
        logger.exception(
            "YouTube transcript extraction failed for video: %s",
            video_id
        )
        raise


def get_title(video_id):
    """Best effort. Returns None if YouTube does not answer."""

    try:
        watch_url = f"https://www.youtube.com/watch?v={video_id}"

        api = (
            "https://www.youtube.com/oembed?format=json&url="
            + urllib.parse.quote(watch_url)
        )

        with urllib.request.urlopen(api, timeout=8) as r:
            return json.loads(r.read().decode("utf-8")).get("title")

    except Exception:
        logger.exception("Failed to fetch YouTube title: %s", video_id)
        return None
