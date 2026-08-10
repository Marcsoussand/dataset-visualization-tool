from __future__ import annotations

import math
import sqlite3
from typing import Any

from app.db.schema import connect
from app.config import settings


def image_url(image_id: int) -> str:
    return f"{settings.api_prefix}/images/{image_id}/file"


def _row_to_dict(row: sqlite3.Row) -> dict[str, Any]:
    return dict(row)


def count_images(connection: sqlite3.Connection) -> int:
    return connection.execute("SELECT COUNT(*) FROM images").fetchone()[0]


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


def list_images(page: int, limit: int) -> tuple[list[dict[str, Any]], int]:
    offset = (page - 1) * limit

    with connect(settings.database_path) as connection:
        total = count_images(connection)
        rows = connection.execute(
            """
            SELECT id, filename, width, height, split
            FROM images
            ORDER BY id
            LIMIT ? OFFSET ?
            """,
            (limit, offset),
        ).fetchall()

        image_ids = [row["id"] for row in rows]
        previews = fetch_preview_captions(connection, image_ids)

    items = []
    for row in rows:
        item = _row_to_dict(row)
        item["preview_caption"] = previews.get(row["id"])
        item["image_url"] = image_url(row["id"])
        items.append(item)

    return items, total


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


def list_outliers(limit: int) -> list[dict[str, Any]]:
    with connect(settings.database_path) as connection:
        rows = connection.execute(
            """
            SELECT id, filename, width, height, split, outlier_score
            FROM images
            WHERE outlier_score IS NOT NULL
            ORDER BY outlier_score DESC
            LIMIT ?
            """,
            (limit,),
        ).fetchall()

        image_ids = [row["id"] for row in rows]
        previews = fetch_preview_captions(connection, image_ids)

    items = []
    for row in rows:
        item = _row_to_dict(row)
        item["preview_caption"] = previews.get(row["id"])
        item["image_url"] = image_url(row["id"])
        items.append(item)

    return items


def fetch_images_by_ids(image_ids: list[int]) -> dict[int, dict[str, Any]]:
    if not image_ids:
        return {}

    placeholders = ",".join("?" for _ in image_ids)
    with connect(settings.database_path) as connection:
        rows = connection.execute(
            f"""
            SELECT id, filename, width, height, split
            FROM images
            WHERE id IN ({placeholders})
            """,
            image_ids,
        ).fetchall()
        previews = fetch_preview_captions(connection, image_ids)

    return {
        row["id"]: {
            **_row_to_dict(row),
            "preview_caption": previews.get(row["id"]),
            "image_url": image_url(row["id"]),
        }
        for row in rows
    }


def total_pages(total: int, limit: int) -> int:
    if total == 0:
        return 0
    return math.ceil(total / limit)
