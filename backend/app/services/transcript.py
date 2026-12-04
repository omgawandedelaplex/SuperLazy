import json
import urllib.parse
import urllib.request

from youtube_transcript_api import YouTubeTranscriptApi


def get_transcript(video_id):
    fetched = YouTubeTranscriptApi().fetch(video_id, languages=["en", "hi"])
    return [
        {"text": s.text, "start": s.start, "duration": s.duration}
        for s in fetched
    ]


def get_title(video_id):
    """Best effort. Returns None if YouTube does not answer."""
    try:
        watch_url = f"https://www.youtube.com/watch?v={video_id}"
        api = "https://www.youtube.com/oembed?format=json&url=" + urllib.parse.quote(watch_url)
        with urllib.request.urlopen(api, timeout=8) as r:
            return json.loads(r.read().decode("utf-8")).get("title")
    except Exception:
        return None