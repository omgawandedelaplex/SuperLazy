
import asyncio

from app.infrastructure.messaging.connection import connect_rabbitmq, close_rabbitmq


async def main():
    try:
        await connect_rabbitmq()
        print("Connection test successful!")
    finally:
        await close_rabbitmq()


asyncio.run(main())
