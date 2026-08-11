from fastapi import APIRouter, HTTPException, Query

from app.db.repository import (
    SortOption,
    SplitFilter,
    filter_image_ids_by_split,
    list_image_ids,
    list_images_by_ids,
    total_pages,
)
from app.models.schemas import PaginatedSearchResponse, ImageSummary, SearchMatchesResponse
from app.services.search import search_by_tags

router = APIRouter(prefix="/search", tags=["search"])


def _parse_tags(q: str | None, tags: str | None) -> list[str]:
    tag_list: list[str] = []
    if tags:
        tag_list.extend(tag.strip() for tag in tags.split(",") if tag.strip())
    if q and q.strip():
        tag_list.append(q.strip())
    return list(dict.fromkeys(tag_list))


@router.get("/semantic/matches", response_model=SearchMatchesResponse)
def semantic_search_matches(
    q: str | None = Query(None, max_length=500),
    tags: str | None = Query(None, max_length=500),
    split: SplitFilter = Query("all"),
) -> SearchMatchesResponse:
    tag_list = _parse_tags(q, tags)

    if tag_list:
        try:
            ranked_matches = search_by_tags(tag_list)
        except FileNotFoundError as error:
            raise HTTPException(status_code=503, detail=str(error)) from error
        except Exception as error:
            raise HTTPException(
                status_code=503,
                detail="Semantic search model is unavailable. Restart the backend after ensuring CLIP is cached.",
            ) from error

        image_ids = filter_image_ids_by_split(
            [image_id for image_id, _ in ranked_matches],
            split,
        )
    elif split != "all":
        image_ids = list_image_ids(split=split)
    else:
        raise HTTPException(
            status_code=400,
            detail="At least one filter is required: search tags and/or a dataset split.",
        )

    return SearchMatchesResponse(tags=tag_list, image_ids=image_ids, total=len(image_ids))


@router.get("/semantic", response_model=PaginatedSearchResponse)
def semantic_search(
    q: str | None = Query(None, max_length=500),
    tags: str | None = Query(None, max_length=500),
    page: int = Query(1, ge=1),
    limit: int = Query(24, ge=1, le=100),
    sort: SortOption = Query("default"),
    split: SplitFilter = Query("all"),
) -> PaginatedSearchResponse:
    tag_list = _parse_tags(q, tags)
    if not tag_list:
        raise HTTPException(status_code=400, detail="At least one search tag is required")

    try:
        ranked_matches = search_by_tags(tag_list)
    except FileNotFoundError as error:
        raise HTTPException(status_code=503, detail=str(error)) from error
    except Exception as error:
        raise HTTPException(
            status_code=503,
            detail="Semantic search model is unavailable. Restart the backend after ensuring CLIP is cached.",
        ) from error

    scores = dict(ranked_matches)
    filtered_items = list_images_by_ids(
        [image_id for image_id, _ in ranked_matches],
        scores=scores,
        sort=sort,
        split=split,
    )

    total = len(filtered_items)
    offset = (page - 1) * limit
    page_items = filtered_items[offset : offset + limit]

    return PaginatedSearchResponse(
        tags=tag_list,
        items=[ImageSummary(**item) for item in page_items],
        page=page,
        limit=limit,
        total=total,
        total_pages=total_pages(total, limit),
        mode="search",
    )
