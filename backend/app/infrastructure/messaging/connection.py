
import aio_pika
from aio_pika.abc import AbstractRobustConnection, AbstractRobustChannel

from app.core.config import settings


connection: AbstractRobustConnection | None = None
channel: AbstractRobustChannel | None = None


async def connect_rabbitmq():
    global connection, channel

    connection = await aio_pika.connect_robust(
        settings.RABBITMQ_URL
    )

    channel = await connection.channel()

    await channel.set_qos(prefetch_count=1)

    print("RabbitMQ connected successfully!")


async def close_rabbitmq():
    global connection, channel

    if channel and not channel.is_closed:
        await channel.close()

    if connection and not connection.is_closed:
        await connection.close()

    channel = None
    connection = None

    print("RabbitMQ connection closed.")


def get_rabbitmq_channel():
    if channel is None or channel.is_closed:
        raise RuntimeError("RabbitMQ channel is not connected")

    return channel
