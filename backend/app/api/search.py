from fastapi import APIRouter, HTTPException, Query

from app.db.repository import fetch_images_by_ids
from app.models.schemas import SearchResponse, SearchResultItem
from app.services.clip_encoder import clip_text_encoder
from app.services.index_loader import get_embedding_index

router = APIRouter(prefix="/search", tags=["search"])


@router.get("/semantic", response_model=SearchResponse)
def semantic_search(
    q: str = Query(..., min_length=1, max_length=500),
    limit: int = Query(20, ge=1, le=100),
) -> SearchResponse:
    query = q.strip()
    if not query:
        raise HTTPException(status_code=400, detail="Query must not be empty")

    try:
        index = get_embedding_index()
    except FileNotFoundError as error:
        raise HTTPException(status_code=503, detail=str(error)) from error

    try:
        query_embedding = clip_text_encoder.encode(query)
    except Exception as error:
        raise HTTPException(
            status_code=503,
            detail="Semantic search model is unavailable. Restart the backend after ensuring CLIP is cached.",
        ) from error
    matches = index.search(query_embedding, limit=limit)
    image_records = fetch_images_by_ids([image_id for image_id, _ in matches])

    results: list[SearchResultItem] = []
    for image_id, score in matches:
        record = image_records.get(image_id)
        if record is None:
            continue
        results.append(
            SearchResultItem(
                image_id=image_id,
                score=score,
                image_url=record["image_url"],
                preview_caption=record.get("preview_caption"),
                filename=record["filename"],
                width=record["width"],
                height=record["height"],
            )
        )

    return SearchResponse(query=query, results=results)
