
from pydantic import BaseModel, Field


class Citation(BaseModel):
    source_id: str
    item_id: str
    title: str
    content_type: str
    page_number: int | None = None
    timestamp: float | None = None


class ChatResponse(BaseModel):
    answer: str
    citations: list[Citation] = Field(default_factory=list)


class ChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=5000)
    conversation_id: str = Field(default="default", min_length=1, max_length=200)
    organization_id: str | None = None