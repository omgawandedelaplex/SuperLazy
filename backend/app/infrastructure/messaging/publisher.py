
import json

import aio_pika

from app.infrastructure.messaging.connection import (
    get_rabbitmq_channel,
)

from app.infrastructure.messaging.queues import (
    get_youtube_queue,
    get_pdf_queue,
)


async def publish_youtube_job(item_id):
    channel = get_rabbitmq_channel()
    queue = get_youtube_queue()

    message = aio_pika.Message(
        body=json.dumps({
            "item_id": str(item_id)
        }).encode(),
        delivery_mode=aio_pika.DeliveryMode.PERSISTENT,
        content_type="application/json",
    )

    await channel.default_exchange.publish(
        message,
        routing_key=queue.name,
    )

    print(f"YouTube job published: {item_id}")


async def publish_pdf_job(item_id):
    channel = get_rabbitmq_channel()
    queue = get_pdf_queue()

    message = aio_pika.Message(
        body=json.dumps({
            "item_id": str(item_id)
        }).encode(),
        delivery_mode=aio_pika.DeliveryMode.PERSISTENT,
        content_type="application/json",
    )

    await channel.default_exchange.publish(
        message,
        routing_key=queue.name,
    )

    print(f"PDF job published: {item_id}")
