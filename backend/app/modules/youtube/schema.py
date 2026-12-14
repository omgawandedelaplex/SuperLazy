from pydantic import BaseModel, Field, field_validator


class ItemAnalysis(BaseModel):
    summary: str = Field(
        min_length=20,
        max_length=1500,
        description="2-3 sentence summary using only facts from the text.",
    )
    key_points: list[str] = Field(
        min_length=1,
        max_length=8,
        description="The most important points, one short sentence each.",
    )
    action_items: list[str] = Field(
        default_factory=list,
        max_length=8,
        description="Concrete things the reader could do. Empty list if none.",
    )
    tags: list[str] = Field(
        min_length=1,
        max_length=6,
        description="Short lowercase topic tags, 1-2 words each.",
    )

    @field_validator("tags")
    @classmethod
    def clean_tags(cls, tags):
        cleaned = []
        for t in tags:
            t = t.strip().lower()
            if t and t not in cleaned:
                cleaned.append(t)
        if not cleaned:
            raise ValueError("no valid tags")
        return cleaned