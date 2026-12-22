
import asyncio
import json
from bson import ObjectId
from app.infrastructure.messaging.connection import (
    connect_rabbitmq,
    close_rabbitmq,
)
from app.infrastructure.messaging.queues import (
    declare_queues,
    get_pdf_queue,
)
from app.modules.pdf.processing import process_pdf_item


async def start_pdf_worker():
    await connect_rabbitmq()
    await declare_queues()

    queue = get_pdf_queue()

    print("PDF worker started. Waiting for jobs...")

    try:
        async with queue.iterator() as queue_iter:
            async for message in queue_iter:
                try:
                    data = json.loads(message.body.decode())
                    item_id = ObjectId(data["item_id"])
                    print(f"Processing PDF item: {item_id}")

                    await asyncio.to_thread(process_pdf_item, item_id)

                    print(f"PDF item completed: {item_id}")

                except Exception as e:
                    print(f"PDF job failed: {e}")
                    await message.reject(requeue=False)

                else:
                    await message.ack()

    finally:
        await close_rabbitmq()


if __name__ == "__main__":
    asyncio.run(start_pdf_worker())
