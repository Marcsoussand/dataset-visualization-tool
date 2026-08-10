from fastapi import APIRouter, HTTPException

from app.models.schemas import ProjectionItem, ProjectionResponse
from app.services.index_loader import get_embedding_index

router = APIRouter(prefix="/projection", tags=["projection"])


@router.get("", response_model=ProjectionResponse)
def get_projection() -> ProjectionResponse:
    try:
        index = get_embedding_index()
    except FileNotFoundError as error:
        raise HTTPException(status_code=503, detail=str(error)) from error

    if index.umap_coords is None:
        raise HTTPException(status_code=503, detail="UMAP projection is not available")

    items = [
        ProjectionItem(image_id=image_id, x=float(coords[0]), y=float(coords[1]))
        for image_id, coords in zip(index.image_ids, index.umap_coords, strict=True)
    ]
    return ProjectionResponse(items=items, total=len(items))
