
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.infrastructure.database.qdrant import create_hybrid_collection

from app.modules.auth import router as auth
from app.modules.users import router as user
from app.modules.items import router as item
from app.modules.chat import router as chat
from app.modules.organizations.router import router as organization_router

from app.infrastructure.messaging.connection import (
    connect_rabbitmq,
    close_rabbitmq,
)
from app.infrastructure.messaging.queues import declare_queues


@asynccontextmanager
async def lifespan(app: FastAPI):
    print("Initializing Qdrant hybrid collection...")
    create_hybrid_collection()
    print("Qdrant hybrid collection is ready!")

    print("Connecting to RabbitMQ...")
    await connect_rabbitmq()

    print("Declaring RabbitMQ queues...")
    await declare_queues()

    yield

    print("Closing RabbitMQ connection...")
    await close_rabbitmq()


app = FastAPI(lifespan=lifespan)

origins = [
    "http://localhost:5173",
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(user.router)
app.include_router(item.router)
app.include_router(chat.router)
app.include_router(organization_router)


@app.get("/health")
def health():
    return {"message": "OK"}
