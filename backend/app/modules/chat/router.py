from fastapi import APIRouter, Depends, HTTPException
from app.modules.chat.schema import ChatRequest, ChatResponse
from app.core.dependencies import get_current_user
from app.modules.rag.generation import ask_brain

router = APIRouter(tags=["Chat"])



@router.post("/chat", response_model=ChatResponse)
def chat(
    request: ChatRequest,
    current_user: dict = Depends(get_current_user),
):
    try:
        user_id = str(current_user["_id"])

        result = ask_brain(
            question=request.message,
            user_id=user_id,
            conversation_id=request.conversation_id,
            organization_id=request.organization_id,
        )

        return ChatResponse(**result)

    except HTTPException:
        raise

    except Exception as e:
        print(f"Chat error: {type(e).__name__}: {e}")

        raise HTTPException(
            status_code=502,
            detail="Unable to generate a response. Please try again."
        )
