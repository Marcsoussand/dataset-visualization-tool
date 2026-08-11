from __future__ import annotations

import math
import sqlite3
from typing import Any, Literal

from app.db.schema import connect
from app.config import settings

SortOption = Literal["default", "outlier_desc", "outlier_asc"]
SplitFilter = Literal["all", "train", "validation", "test"]


def image_url(image_id: int) -> str:
    return f"{settings.api_prefix}/images/{image_id}/file"


def _row_to_dict(row: sqlite3.Row) -> dict[str, Any]:
    return dict(row)


def count_images(connection: sqlite3.Connection, split: SplitFilter = "all") -> int:
    if split == "all":
        return connection.execute("SELECT COUNT(*) FROM images").fetchone()[0]
    return connection.execute(
        "SELECT COUNT(*) FROM images WHERE split = ?",
        (split,),
    ).fetchone()[0]


def fetch_preview_captions(connection: sqlite3.Connection, image_ids: list[int]) -> dict[int, str]:
    if not image_ids:
        return {}

    placeholders = ",".join("?" for _ in image_ids)
    rows = connection.execute(
        f"""
        SELECT image_id, text
        FROM captions
        WHERE caption_index = 0 AND image_id IN ({placeholders})
        """,
        image_ids,
    ).fetchall()
    return {row["image_id"]: row["text"] for row in rows}


def _order_clause(sort: SortOption) -> str:
    if sort == "outlier_desc":
        return "outlier_score IS NULL, outlier_score DESC, id ASC"
    if sort == "outlier_asc":
        return "outlier_score IS NULL, outlier_score ASC, id ASC"
    return "id ASC"


def _build_summary(row: sqlite3.Row, previews: dict[int, str], score: float | None = None) -> dict[str, Any]:
    item = _row_to_dict(row)
    item["preview_caption"] = previews.get(row["id"])
    item["image_url"] = image_url(row["id"])
    if score is not None:
        item["score"] = score
    return item


def list_images(
    page: int,
    limit: int,
    sort: SortOption = "default",
    split: SplitFilter = "all",
) -> tuple[list[dict[str, Any]], int]:
    offset = (page - 1) * limit
    order_clause = _order_clause(sort)

    with connect(settings.database_path) as connection:
        total = count_images(connection, split)

        if split == "all":
            rows = connection.execute(
                f"""
                SELECT id, filename, width, height, split, outlier_score
                FROM images
                ORDER BY {order_clause}
                LIMIT ? OFFSET ?
                """,
                (limit, offset),
            ).fetchall()
        else:
            rows = connection.execute(
                f"""
                SELECT id, filename, width, height, split, outlier_score
                FROM images
                WHERE split = ?
                ORDER BY {order_clause}
                LIMIT ? OFFSET ?
                """,
                (split, limit, offset),
            ).fetchall()

        image_ids = [row["id"] for row in rows]
        previews = fetch_preview_captions(connection, image_ids)

    items = [_build_summary(row, previews) for row in rows]
    return items, total


def list_all_images(
    sort: SortOption = "default",
    split: SplitFilter = "all",
) -> list[dict[str, Any]]:
    order_clause = _order_clause(sort)

    with connect(settings.database_path) as connection:
        if split == "all":
            rows = connection.execute(
                f"""
                SELECT id, filename, width, height, split, outlier_score
                FROM images
                ORDER BY {order_clause}
                """
            ).fetchall()
        else:
            rows = connection.execute(
                f"""
                SELECT id, filename, width, height, split, outlier_score
                FROM images
                WHERE split = ?
                ORDER BY {order_clause}
                """,
                (split,),
            ).fetchall()

        image_ids = [row["id"] for row in rows]
        previews = fetch_preview_captions(connection, image_ids)

    return [_build_summary(row, previews) for row in rows]


def list_image_ids(split: SplitFilter = "all") -> list[int]:
    with connect(settings.database_path) as connection:
        if split == "all":
            rows = connection.execute("SELECT id FROM images ORDER BY id ASC").fetchall()
        else:
            rows = connection.execute(
                "SELECT id FROM images WHERE split = ? ORDER BY id ASC",
                (split,),
            ).fetchall()
    return [row["id"] for row in rows]


def filter_image_ids_by_split(image_ids: list[int], split: SplitFilter) -> list[int]:
    if split == "all" or not image_ids:
        return image_ids

    placeholders = ",".join("?" for _ in image_ids)
    with connect(settings.database_path) as connection:
        rows = connection.execute(
            f"""
            SELECT id
            FROM images
            WHERE id IN ({placeholders}) AND split = ?
            ORDER BY id ASC
            """,
            [*image_ids, split],
        ).fetchall()
    return [row["id"] for row in rows]


def list_images_by_ids(
    image_ids: list[int],
    scores: dict[int, float] | None = None,
    sort: SortOption = "default",
    split: SplitFilter = "all",
) -> list[dict[str, Any]]:
    if not image_ids:
        return []

    placeholders = ",".join("?" for _ in image_ids)
    order_clause = _order_clause(sort)

    with connect(settings.database_path) as connection:
        query = f"""
            SELECT id, filename, width, height, split, outlier_score
            FROM images
            WHERE id IN ({placeholders})
        """
        params: list[Any] = list(image_ids)

        if split != "all":
            query += " AND split = ?"
            params.append(split)

        rows = connection.execute(query, params).fetchall()
        previews = fetch_preview_captions(connection, [row["id"] for row in rows])

    items = [
        _build_summary(row, previews, scores.get(row["id"]) if scores else None)
        for row in rows
    ]

    if scores and sort == "default":
        items.sort(key=lambda item: scores.get(item["id"], 0.0), reverse=True)
    elif sort in {"outlier_desc", "outlier_asc"}:
        reverse = sort == "outlier_desc"
        items.sort(
            key=lambda item: (item["outlier_score"] is None, item["outlier_score"] or 0.0),
            reverse=reverse,
        )

    return items


def get_image(image_id: int) -> dict[str, Any] | None:
    with connect(settings.database_path) as connection:
        row = connection.execute(
            """
            SELECT id, filename, width, height, file_size, split, outlier_score
            FROM images
            WHERE id = ?
            """,
            (image_id,),
        ).fetchone()
        if row is None:
            return None

        captions = connection.execute(
            """
            SELECT caption_index, text
            FROM captions
            WHERE image_id = ?
            ORDER BY caption_index
            """,
            (image_id,),
        ).fetchall()

    result = _row_to_dict(row)
    result["captions"] = [_row_to_dict(caption) for caption in captions]
    result["image_url"] = image_url(image_id)
    return result


def get_image_file_record(image_id: int) -> dict[str, Any] | None:
    with connect(settings.database_path) as connection:
        row = connection.execute(
            "SELECT id, filename FROM images WHERE id = ?",
            (image_id,),
        ).fetchone()
    return _row_to_dict(row) if row else None


def total_pages(total: int, limit: int) -> int:
    if total == 0:
        return 0
    return math.ceil(total / limit)
