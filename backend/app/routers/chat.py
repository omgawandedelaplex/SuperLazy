
from fastapi import APIRouter, Depends, HTTPException
from pydantic import Field
from app.models.chat_model import ChatRequest, ChatResponse
from langchain_groq import ChatGroq
from langchain_core.messages import SystemMessage, HumanMessage

from app.core.dependencies import get_current_user


router = APIRouter(tags=["Chat"])

llm = ChatGroq(
    model="openai/gpt-oss-120b",
    temperature=0.8,
)


@router.post("/chat", response_model=ChatResponse)
async def chat(
    request: ChatRequest,
    current_user: dict = Depends(get_current_user),
):
    try:
        messages = [
            SystemMessage(
                content="you are a comedian how make very funny jokes "            ),
            HumanMessage(content=request.message),
        ]

        response = await llm.ainvoke(messages)

        return ChatResponse(answer=response.content)

    except Exception:
        raise HTTPException(
            status_code=502,
            detail="Unable to generate a response. Please try again."
        )
