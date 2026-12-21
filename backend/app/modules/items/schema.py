from datetime import datetime
from enum import Enum
from typing import Annotated

from pydantic import BaseModel, BeforeValidator, Field, HttpUrl

PyObjectId = Annotated[str, BeforeValidator(str)]


class ItemType(str, Enum):
    youtube = "youtube"
    article = "article"
    note = "note"
    pdf = "pdf"


class ItemStatus(str, Enum):
    processing = "processing"
    done = "done"
    failed = "failed"



class ItemCreate(BaseModel):
    url: HttpUrl
    note: str | None = Field(default=None, max_length=20000)
    organization_id: str | None = None


class ItemListOut(BaseModel):
    id: PyObjectId = Field(alias="_id")
    organization_id: PyObjectId | None = None
    type: ItemType
    url: str | None = None
    title: str
    thumbnail: str | None = None
    author: str | None = None
    duration_seconds: int | None = None
    status: ItemStatus
    error: str | None = None
    summary: str | None = None
    tags: list[str] = []
    collection_ids: list[PyObjectId] = []
    created_at: datetime


class TranscriptSegment(BaseModel):
    text: str
    start: float
    duration: float


class ItemDetailOut(ItemListOut):
    key_points: list[str] = []
    action_items: list[str] = []
    transcript: list[TranscriptSegment] = Field(default_factory=list)
    note: str | None = None
    
    
class ItemPageOut(BaseModel):
    items: list[ItemListOut]
    page: int
    limit: int
    total: int
    total_pages: int