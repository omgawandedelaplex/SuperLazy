
from pathlib import Path

from bson import ObjectId
from fastapi import (
    APIRouter,
    Depends,
    File,
    Form,
    HTTPException,
    Query,
    UploadFile,
)

from app.core.dependencies import get_current_user
from app.core.permissions import require_organization_member
from app.infrastructure.storage.r2 import upload_pdf, delete_pdf
from app.modules.items import service
from app.modules.items.helper import detect_source, now
from app.modules.items.schema import (
    ItemCreate,
    ItemDetailOut,
    ItemListOut,
    ItemPageOut,
    ItemStatus,
    ItemType,
)


router = APIRouter()

MAX_PDF_SIZE_BYTES = 50 * 1024 * 1024


@router.get(
    "/items",
    response_model=ItemPageOut,
    response_model_by_alias=False,
)
async def get_items(
    item_type: ItemType | None = Query(None, alias="type"),
    status: ItemStatus | None = None,
    tag: str | None = None,
    q: str | None = None,
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    current_user: dict = Depends(get_current_user),
    organization_id: str | None = None,
):
    if organization_id is not None:
        require_organization_member(
            user_id=current_user["_id"],
            organization_id=organization_id,
        )

    return service.list_items(
        user_id=current_user["_id"],
        organization_id=(
            ObjectId(organization_id) if organization_id else None
        ),
        item_type=item_type,
        status=status,
        tag=tag,
        search=q,
        page=page,
        limit=limit,
    )


@router.get(
    "/items/{item_id}",
    response_model=ItemDetailOut,
    response_model_by_alias=False,
)
async def get_item(
    item_id: str,
    current_user: dict = Depends(get_current_user),
    organization_id: str | None = None,
):
    if not ObjectId.is_valid(item_id):
        raise HTTPException(
            status_code=404,
            detail="Item not found",
        )

    return service.get_item(
        user_id=current_user["_id"],
        item_id=item_id,
        organization_id=organization_id,
    )


@router.post(
    "/items",
    status_code=202,
    response_model=ItemListOut,
    response_model_by_alias=False,
)
async def create_item(
    body: ItemCreate,
    current_user: dict = Depends(get_current_user),
):
    return await service.create_item(
        body,
        current_user,
        detect_source_func=detect_source,
        now_func=now,
    )


@router.post(
    "/items/upload",
    status_code=202,
)
async def upload_pdf_item(
    file: UploadFile = File(...),
    note: str | None = Form(None),
    organization_id: str | None = Form(None),
    current_user: dict = Depends(get_current_user),
):
    if not file.filename or Path(file.filename).suffix.lower() != ".pdf":
        raise HTTPException(
            status_code=400,
            detail="Only PDF files are allowed",
        )

    if file.content_type != "application/pdf":
        raise HTTPException(
            status_code=400,
            detail="Invalid file type",
        )

    content = await file.read()

    if not content:
        raise HTTPException(
            status_code=400,
            detail="Uploaded PDF is empty",
        )

    if not content.startswith(b"%PDF-"):
        raise HTTPException(
            status_code=400,
            detail="Invalid PDF file",
        )

    if len(content) > MAX_PDF_SIZE_BYTES:
        raise HTTPException(
            status_code=413,
            detail="PDF file exceeds the 50 MB size limit",
        )

    return await service.upload_pdf_item(
        content=content,
        filename=file.filename,
        note=note,
        organization_id=organization_id,
        current_user=current_user,
        now_func=now,
        upload_func=upload_pdf,
        delete_func=delete_pdf,
    )
