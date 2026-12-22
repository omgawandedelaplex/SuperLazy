
from aio_pika.abc import AbstractRobustQueue

from app.infrastructure.messaging.connection import (
    get_rabbitmq_channel,
)


youtube_queue: AbstractRobustQueue | None = None
pdf_queue: AbstractRobustQueue | None = None


async def declare_queues():
    global youtube_queue, pdf_queue

    channel = get_rabbitmq_channel()

    youtube_queue = await channel.declare_queue(
        "youtube_queue",
        durable=True,
    )

    pdf_queue = await channel.declare_queue(
        "pdf_queue",
        durable=True,
    )

    print("YouTube queue declared successfully!")
    print("PDF queue declared successfully!")


def get_youtube_queue():
    if youtube_queue is None:
        raise RuntimeError("YouTube queue is not initialized")

    return youtube_queue


def get_pdf_queue():
    if pdf_queue is None:
        raise RuntimeError("PDF queue is not initialized")

    return pdf_queue
