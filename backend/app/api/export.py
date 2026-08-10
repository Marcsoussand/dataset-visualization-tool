import csv
import io
import json
from typing import Literal

from fastapi import APIRouter, HTTPException, Query
from fastapi.responses import Response

from app.db.repository import SplitFilter, SortOption, list_all_images, list_images_by_ids
from app.services.search import search_by_tags

router = APIRouter(prefix="/export", tags=["export"])

ExportFormat = Literal["csv", "json"]

EXPORT_FIELDS = (
    "id",
    "filename",
    "width",
    "height",
    "split",
    "outlier_score",
    "preview_caption",
    "score",
)


def _parse_tags(tags: str | None) -> list[str]:
    if not tags:
        return []
    return list(dict.fromkeys(tag.strip() for tag in tags.split(",") if tag.strip()))


def _collect_export_rows(
    sort: SortOption,
    split: SplitFilter,
    tags: list[str],
) -> tuple[list[dict], dict]:
    metadata: dict = {"mode": "browse", "sort": sort, "split": split, "tags": tags}

    if tags:
        try:
            ranked_matches = search_by_tags(tags)
        except FileNotFoundError as error:
            raise HTTPException(status_code=503, detail=str(error)) from error

        scores = dict(ranked_matches)
        items = list_images_by_ids(
            [image_id for image_id, _ in ranked_matches],
            scores=scores,
            sort=sort,
            split=split,
        )
        metadata["mode"] = "search"
        return items, metadata

    items = list_all_images(sort=sort, split=split)
    return items, metadata


def _serialize_row(item: dict) -> dict:
    return {
        "id": item["id"],
        "filename": item["filename"],
        "width": item["width"],
        "height": item["height"],
        "split": item["split"],
        "outlier_score": item.get("outlier_score"),
        "preview_caption": item.get("preview_caption"),
        "score": item.get("score"),
    }


@router.get("/dataset")
def export_dataset(
    format: ExportFormat = Query("json"),
    sort: SortOption = Query("default"),
    split: SplitFilter = Query("all"),
    tags: str | None = Query(None, max_length=500),
) -> Response:
    tag_list = _parse_tags(tags)
    items, metadata = _collect_export_rows(sort, split, tag_list)
    rows = [_serialize_row(item) for item in items]

    filename_base = "flickr8k-export"
    if tag_list:
        filename_base += "-search"

    if format == "json":
        payload = {
            **metadata,
            "total": len(rows),
            "items": rows,
        }
        content = json.dumps(payload, indent=2)
        media_type = "application/json"
        filename = f"{filename_base}.json"
    else:
        buffer = io.StringIO()
        writer = csv.DictWriter(buffer, fieldnames=EXPORT_FIELDS)
        writer.writeheader()
        for row in rows:
            writer.writerow(row)
        content = buffer.getvalue()
        media_type = "text/csv"
        filename = f"{filename_base}.csv"

    return Response(
        content=content,
        media_type=media_type,
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
