from fastapi import APIRouter, Depends, HTTPException

from app.core.dependencies import get_current_user
from app.modules.users.schema import UserOut

router = APIRouter()


@router.get("/me", response_model=UserOut, response_model_by_alias=False)
def read_me(current_user: dict = Depends(get_current_user)):
    return current_user


@router.get("/users/{user_id}", response_model=UserOut, response_model_by_alias=False)
def get_user_by_id(user_id: str, current_user: dict = Depends(get_current_user)):
    if user_id != str(current_user["_id"]):
        raise HTTPException(status_code=403, detail="Not allowed")
    return current_user