from fastapi import APIRouter, HTTPException, Query
from fastapi.responses import FileResponse

from app.config import settings
from app.db.repository import (
    SplitFilter,
    SortOption,
    get_image,
    get_image_file_record,
    list_images,
    total_pages,
)
from app.db.schema import get_stats
from app.models.schemas import (
    CaptionOut,
    DatasetStats,
    ImageDetail,
    ImageSummary,
    PaginatedImages,
    ProjectionPoint,
)
from app.services.index_loader import get_embedding_index

router = APIRouter(prefix="/images", tags=["images"])


@router.get("/stats", response_model=DatasetStats)
def dataset_stats() -> DatasetStats:
    stats = get_stats(settings.database_path)
    try:
        indexed_images = len(get_embedding_index().image_ids)
    except FileNotFoundError:
        indexed_images = 0

    return DatasetStats(
        images=stats["images"],
        captions=stats["captions"],
        indexed_images=indexed_images,
    )


@router.get("", response_model=PaginatedImages)
def browse_images(
    page: int = Query(1, ge=1),
    limit: int = Query(24, ge=1, le=100),
    sort: SortOption = Query("default"),
    split: SplitFilter = Query("all"),
) -> PaginatedImages:
    items, total = list_images(page, limit, sort=sort, split=split)
    return PaginatedImages(
        items=[ImageSummary(**item) for item in items],
        page=page,
        limit=limit,
        total=total,
        total_pages=total_pages(total, limit),
        mode="browse",
    )


@router.get("/{image_id}", response_model=ImageDetail)
def image_detail(image_id: int) -> ImageDetail:
    record = get_image(image_id)
    if record is None:
        raise HTTPException(status_code=404, detail="Image not found")

    projection = None
    try:
        coords = get_embedding_index().get_coords(image_id)
        if coords is not None:
            projection = ProjectionPoint(x=coords[0], y=coords[1])
    except FileNotFoundError:
        projection = None

    return ImageDetail(
        id=record["id"],
        filename=record["filename"],
        width=record["width"],
        height=record["height"],
        file_size=record["file_size"],
        split=record["split"],
        outlier_score=record["outlier_score"],
        captions=[CaptionOut(**caption) for caption in record["captions"]],
        image_url=record["image_url"],
        projection=projection,
    )


@router.get("/{image_id}/file")
def image_file(image_id: int) -> FileResponse:
    record = get_image_file_record(image_id)
    if record is None:
        raise HTTPException(status_code=404, detail="Image not found")

    file_path = settings.images_dir / record["filename"]
    if not file_path.exists():
        raise HTTPException(status_code=404, detail="Image file not found on disk")

    return FileResponse(file_path, media_type="image/jpeg")
