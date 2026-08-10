from fastapi import APIRouter

from app.models.schemas import FiltersResponse
from app.services.keywords import get_available_splits, get_suggested_keywords

router = APIRouter(prefix="/filters", tags=["filters"])

SORT_OPTIONS = ["default", "outlier_desc", "outlier_asc"]


@router.get("", response_model=FiltersResponse)
def get_filters() -> FiltersResponse:
    return FiltersResponse(
        splits=get_available_splits(),
        suggested_keywords=get_suggested_keywords(),
        sort_options=SORT_OPTIONS,
    )
