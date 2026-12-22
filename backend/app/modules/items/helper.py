import hashlib
from datetime import datetime, timezone
from urllib.parse import parse_qs, urlparse


def now():
    return datetime.now(timezone.utc)


def detect_source(url: str) -> tuple[str, str, str]:
    u = urlparse(url)

    host = (
        u.netloc.lower()
        .removeprefix("www.")
        .removeprefix("m.")
    )

    video_id = None

    if host == "youtu.be":
        video_id = u.path.lstrip("/") or None

    elif host in ("youtube.com", "music.youtube.com"):
        if u.path == "/watch":
            video_id = parse_qs(u.query).get("v", [None])[0]
        else:
            parts = u.path.split("/")

            if len(parts) > 2 and parts[1] in ("shorts", "embed", "live"):
                video_id = parts[2] or None

    if video_id:
        return "youtube", video_id, host

    clean = f"{host}{u.path.rstrip('/')}"
    return "article", hashlib.sha256(clean.encode()).hexdigest(), host