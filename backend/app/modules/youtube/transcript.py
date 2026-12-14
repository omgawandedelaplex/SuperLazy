
import json
import logging
import os
import time
import urllib.error
import urllib.parse
import urllib.request

from dotenv import load_dotenv

load_dotenv()

logger = logging.getLogger(__name__)

SUPADATA_BASE_URL = "https://api.supadata.ai/v1"
POLL_INTERVAL_SECONDS = 3
MAX_POLL_ATTEMPTS = 40


class TranscriptProviderError(Exception):
    """Raised when a transcript provider cannot return a transcript."""


def supadata_request(url, params=None):
    """
    Send an authenticated GET request to Supadata.
    """

    api_key = os.getenv("SUPADATA_API_KEY")

    if not api_key:
        raise RuntimeError("SUPADATA_API_KEY is missing")

    if params:
        url += "?" + urllib.parse.urlencode(params)

    request = urllib.request.Request(
        url,
        headers={
            "x-api-key": api_key,
            "Accept": "application/json",
        },
        method="GET",
    )

    try:
        with urllib.request.urlopen(request, timeout=30) as response:
            data = response.read().decode("utf-8")
            result = json.loads(data)

            if not isinstance(result, dict):
                raise TranscriptProviderError(
                    "Supadata returned an unexpected response"
                )

            return result

    except urllib.error.HTTPError as exc:
        error_body = exc.read().decode(
            "utf-8",
            errors="replace"
        )

        logger.error(
            "Supadata HTTP error: status=%s response=%s",
            exc.code,
            error_body,
        )

        raise TranscriptProviderError(
            f"Supadata returned HTTP {exc.code}"
        ) from exc

    except urllib.error.URLError:
        logger.exception("Could not connect to Supadata")
        raise

    except json.JSONDecodeError as exc:
        logger.exception("Supadata returned invalid JSON")
        raise TranscriptProviderError(
            "Invalid response from transcript provider"
        ) from exc


def wait_for_transcript_job(job_id):
    """
    Poll Supadata until an asynchronous transcript job completes.
    """

    job_url = (
        f"{SUPADATA_BASE_URL}/transcript/"
        f"{urllib.parse.quote(job_id, safe='')}"
    )

    for attempt in range(MAX_POLL_ATTEMPTS):
        time.sleep(POLL_INTERVAL_SECONDS)

        result = supadata_request(job_url)

        status = result.get("status")

        logger.info(
            "Supadata job %s status: %s",
            job_id,
            status,
        )

        if status == "completed":
            return result

        if status == "failed":
            raise TranscriptProviderError(
                f"Supadata transcript job failed: "
                f"{result.get('error', 'Unknown error')}"
            )

        if status not in ("queued", "active"):
            raise TranscriptProviderError(
                f"Unexpected Supadata job status: {status}"
            )

    raise TranscriptProviderError(
        "Supadata transcript job timed out"
    )


def get_transcript(video_id):
    """
    Fetch a YouTube transcript through Supadata.

    Returns the same format as the old transcript service:
    [
        {
            "text": "...",
            "start": 0.0,
            "duration": 3.5
        }
    ]
    """

    if not video_id:
        raise ValueError("YouTube video ID is required")

    video_url = (
        f"https://www.youtube.com/watch?v={video_id}"
    )

    logger.info(
        "Requesting transcript from Supadata for video: %s",
        video_id,
    )

    result = supadata_request(
        f"{SUPADATA_BASE_URL}/transcript",
        params={
            "url": video_url,
            "lang": "en",
            "mode": "native",
        },
    )

    # Handle asynchronous processing.
    job_id = result.get("jobId")

    if job_id:
        logger.info(
            "Supadata created transcript job: %s",
            job_id,
        )

        result = wait_for_transcript_job(job_id)

    # Supadata can return an error in the response body.
    if result.get("error"):
        raise TranscriptProviderError(
            f"Supadata error: {result.get('error')}"
        )

    content = result.get("content")

    if isinstance(content, str):
        if not content.strip():
            raise TranscriptProviderError(
                "Supadata returned an empty transcript"
            )

        # Preserve compatibility with the old segment format.
        transcript = [
            {
                "text": content,
                "start": 0.0,
                "duration": 0.0,
            }
        ]

    elif isinstance(content, list):
        transcript = []

        for segment in content:
            if not isinstance(segment, dict):
                continue

            text = segment.get("text")

            if not isinstance(text, str) or not text.strip():
                continue

            try:
                start = float(segment.get("offset", 0)) / 1000
                duration = float(segment.get("duration", 0)) / 1000
            except (TypeError, ValueError):
                raise TranscriptProviderError(
                    "Supadata returned invalid timestamps"
                )

            transcript.append({
                "text": text,
                "start": start,
                "duration": duration,
            })

    else:
        raise TranscriptProviderError(
            "Supadata did not return transcript content"
        )

    if not transcript:
        raise TranscriptProviderError(
            "No valid transcript segments were returned"
        )

    logger.info(
        "Transcript successfully retrieved. Video: %s, segments: %s",
        video_id,
        len(transcript),
    )

    return transcript


def get_title(video_id):
    """
    Best-effort YouTube title retrieval.
    Returns None if YouTube does not respond.
    """

    try:
        watch_url = (
            f"https://www.youtube.com/watch?v={video_id}"
        )

        api = (
            "https://www.youtube.com/oembed?format=json&url="
            + urllib.parse.quote(watch_url)
        )

        with urllib.request.urlopen(api, timeout=8) as response:
            return json.loads(
                response.read().decode("utf-8")
            ).get("title")

    except Exception:
        logger.exception(
            "Failed to fetch YouTube title: %s",
            video_id,
        )
        return None






def create_chunks(transcript):

    # Convert transcript segments into one text
    full_text = " ".join(
        segment["text"] for segment in transcript
    )

    # Create splitter
    splitter = RecursiveCharacterTextSplitter(
        chunk_size=500,
        chunk_overlap=100
    )

    # Split transcript
    chunks = splitter.split_text(full_text)

    return chunks
