from fastapi import APIRouter, Query

from app.models.schemas import OutlierItem, OutliersResponse
from app.db.repository import list_outliers

router = APIRouter(prefix="/outliers", tags=["outliers"])


@router.get("", response_model=OutliersResponse)
def get_outliers(limit: int = Query(50, ge=1, le=200)) -> OutliersResponse:
    items = list_outliers(limit)
    return OutliersResponse(items=[OutlierItem(**item) for item in items])
