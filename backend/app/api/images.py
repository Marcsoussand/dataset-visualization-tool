from fastapi import APIRouter, HTTPException, Query
from fastapi.responses import FileResponse

from app.config import settings
from app.db.repository import (
    SplitFilter,
    SortOption,
    get_image,
    get_image_file_record,
    list_images,
    list_images_by_ids,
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
    SimilarImagesResponse,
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


@router.get("/{image_id}/similar", response_model=SimilarImagesResponse)
def similar_images(
    image_id: int,
    limit: int = Query(12, ge=1, le=48),
) -> SimilarImagesResponse:
    record = get_image(image_id)
    if record is None:
        raise HTTPException(status_code=404, detail="Image not found")

    try:
        index = get_embedding_index()
        matches = index.similar_images(image_id, limit=limit)
    except FileNotFoundError as error:
        raise HTTPException(status_code=503, detail=str(error)) from error

    if not matches:
        return SimilarImagesResponse(source_image_id=image_id, items=[])

    scores = dict(matches)
    items = list_images_by_ids([match_id for match_id, _ in matches], scores=scores, sort="default")
    items.sort(key=lambda item: scores.get(item["id"], 0.0), reverse=True)

    return SimilarImagesResponse(
        source_image_id=image_id,
        items=[ImageSummary(**item) for item in items],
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
