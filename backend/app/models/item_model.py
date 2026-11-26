from datetime import datetime
from enum import Enum
from typing import Annotated

from pydantic import BaseModel, BeforeValidator, Field, HttpUrl

PyObjectId = Annotated[str, BeforeValidator(str)]


class ItemType(str, Enum):
    youtube = "youtube"
    article = "article"
    note = "note"


class ItemStatus(str, Enum):
    processing = "processing"
    done = "done"
    failed = "failed"  


class ItemCreate(BaseModel):
    url: HttpUrl
    note: str | None = Field(default=None, max_length=20000)  # optional now


class ItemListOut(BaseModel):
    id: PyObjectId = Field(alias="_id")
    type: ItemType
    url: str | None = None
    title: str
    thumbnail: str | None = None
    author: str | None = None
    duration_seconds: int | None = None
    status: ItemStatus
    summary: str | None = None
    tags: list[str] = []
    collection_ids: list[PyObjectId] = []
    created_at: datetime