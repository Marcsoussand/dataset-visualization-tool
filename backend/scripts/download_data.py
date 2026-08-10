"""Download Flickr8k from HuggingFace and ingest into local storage + SQLite."""

from __future__ import annotations

import argparse
import sys
from pathlib import Path

from PIL import Image
from tqdm import tqdm

BACKEND_ROOT = Path(__file__).resolve().parents[1]
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from app.config import settings  # noqa: E402
from app.db.schema import connect, get_stats, init_db  # noqa: E402

DATASET_NAME = "jxie/flickr8k"
SPLITS = ("train", "validation", "test")
CAPTION_FIELDS = tuple(f"caption_{index}" for index in range(5))


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Download and ingest Flickr8k dataset.")
    parser.add_argument(
        "--limit",
        type=int,
        default=None,
        help="Maximum number of images to ingest (useful for quick smoke tests).",
    )
    parser.add_argument(
        "--force",
        action="store_true",
        help="Re-download and rebuild the database even if data already exists.",
    )
    return parser.parse_args()


def save_image(image: Image.Image, destination: Path) -> int:
    destination.parent.mkdir(parents=True, exist_ok=True)
    rgb_image = image.convert("RGB")
    rgb_image.save(destination, format="JPEG", quality=95)
    return destination.stat().st_size


def ingest_split(
    split: str,
    limit: int | None,
    processed_so_far: int,
    connection,
) -> int:
    from datasets import load_dataset

    if limit is not None and processed_so_far >= limit:
        return processed_so_far

    dataset = load_dataset(DATASET_NAME, split=split)
    total_rows = len(dataset)
    if limit is not None:
        remaining = limit - processed_so_far
        total_rows = min(total_rows, remaining)

    progress = tqdm(dataset.select(range(total_rows)), desc=f"Ingesting {split}", unit="img")

    for index, row in enumerate(progress):
        if limit is not None and processed_so_far >= limit:
            break

        filename = f"{split}_{index:05d}.jpg"
        image_path = settings.images_dir / filename
        file_size = save_image(row["image"], image_path)
        width, height = row["image"].size

        cursor = connection.execute(
            """
            INSERT INTO images (filename, width, height, file_size, split)
            VALUES (?, ?, ?, ?, ?)
            """,
            (filename, width, height, file_size, split),
        )
        image_id = cursor.lastrowid

        for caption_index, field in enumerate(CAPTION_FIELDS):
            connection.execute(
                """
                INSERT INTO captions (image_id, caption_index, text)
                VALUES (?, ?, ?)
                """,
                (image_id, caption_index, row[field]),
            )

        processed_so_far += 1

    return processed_so_far


def reset_storage(connection) -> None:
    connection.executescript(
        """
        DELETE FROM captions;
        DELETE FROM images;
        DELETE FROM sqlite_sequence WHERE name IN ('images', 'captions');
        """
    )
    connection.commit()

    if settings.images_dir.exists():
        for image_file in settings.images_dir.glob("*.jpg"):
            image_file.unlink()


def main() -> None:
    args = parse_args()
    init_db(settings.database_path)

    existing = get_stats(settings.database_path)
    if existing["images"] > 0 and not args.force:
        print(
            f"Database already contains {existing['images']} images "
            f"and {existing['captions']} captions. Use --force to rebuild."
        )
        return

    settings.images_dir.mkdir(parents=True, exist_ok=True)

    with connect(settings.database_path) as connection:
        if args.force and existing["images"] > 0:
            reset_storage(connection)

        processed = 0
        for split in SPLITS:
            processed = ingest_split(split, args.limit, processed, connection)
            connection.commit()

    stats = get_stats(settings.database_path)
    print(f"Done. Images: {stats['images']}, captions: {stats['captions']}")


if __name__ == "__main__":
    main()
