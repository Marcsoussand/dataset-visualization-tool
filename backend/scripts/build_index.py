"""Precompute CLIP embeddings, outlier scores, and UMAP projection."""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

import numpy as np
import torch
from PIL import Image
from tqdm import tqdm
from transformers import CLIPModel, CLIPProcessor

BACKEND_ROOT = Path(__file__).resolve().parents[1]
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from app.config import settings  # noqa: E402
from app.db.schema import connect  # noqa: E402
from app.services.outlier import compute_outlier_scores  # noqa: E402
from app.services.projection import compute_umap_projection  # noqa: E402


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Build CLIP embedding index and projections.")
    parser.add_argument(
        "--limit",
        type=int,
        default=None,
        help="Maximum number of images to index (useful for quick smoke tests).",
    )
    parser.add_argument(
        "--force",
        action="store_true",
        help="Rebuild artifacts even if they already exist.",
    )
    parser.add_argument(
        "--batch-size",
        type=int,
        default=settings.embedding_batch_size,
        help="Batch size for CLIP encoding.",
    )
    return parser.parse_args()


def artifacts_exist() -> bool:
    required = (
        settings.embeddings_path,
        settings.umap_path,
        settings.image_id_map_path,
        settings.index_metadata_path,
    )
    return all(path.exists() for path in required)


def fetch_image_records(limit: int | None) -> list[tuple[int, str]]:
    query = "SELECT id, filename FROM images ORDER BY id"
    if limit is not None:
        query += f" LIMIT {int(limit)}"

    with connect(settings.database_path) as connection:
        rows = connection.execute(query).fetchall()
    return [(row["id"], row["filename"]) for row in rows]


def load_clip_model() -> tuple[CLIPModel, CLIPProcessor, torch.device]:
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    processor = CLIPProcessor.from_pretrained(settings.clip_model_name)
    model = CLIPModel.from_pretrained(settings.clip_model_name)
    model.eval()
    model.to(device)
    return model, processor, device


def encode_images(
    records: list[tuple[int, str]],
    model: CLIPModel,
    processor: CLIPProcessor,
    device: torch.device,
    batch_size: int,
) -> np.ndarray:
    embeddings: list[np.ndarray] = []

    for start in tqdm(range(0, len(records), batch_size), desc="Encoding images", unit="batch"):
        batch = records[start : start + batch_size]
        images = [
            Image.open(settings.images_dir / filename).convert("RGB")
            for _, filename in batch
        ]

        inputs = processor(images=images, return_tensors="pt", padding=True)
        inputs = {key: value.to(device) for key, value in inputs.items()}

        with torch.no_grad():
            image_features = model.get_image_features(**inputs)
            if not isinstance(image_features, torch.Tensor):
                image_features = image_features.pooler_output
            features = image_features / image_features.norm(dim=-1, keepdim=True)
            embeddings.append(features.cpu().numpy())

    return np.vstack(embeddings).astype(np.float32)


def save_artifacts(
    embeddings: np.ndarray,
    image_ids: list[int],
    umap_coords: np.ndarray,
    outlier_scores: np.ndarray,
) -> None:
    settings.artifacts_dir.mkdir(parents=True, exist_ok=True)

    np.save(settings.embeddings_path, embeddings)
    np.save(settings.umap_path, umap_coords)
    settings.image_id_map_path.write_text(
        json.dumps(image_ids, indent=2),
        encoding="utf-8",
    )

    metadata = {
        "clip_model_name": settings.clip_model_name,
        "embedding_dim": int(embeddings.shape[1]),
        "image_count": len(image_ids),
        "outlier_k_neighbors": settings.outlier_k_neighbors,
    }
    settings.index_metadata_path.write_text(
        json.dumps(metadata, indent=2),
        encoding="utf-8",
    )

    with connect(settings.database_path) as connection:
        for image_id, score in zip(image_ids, outlier_scores, strict=True):
            connection.execute(
                "UPDATE images SET outlier_score = ? WHERE id = ?",
                (float(score), image_id),
            )
        connection.commit()


def main() -> None:
    args = parse_args()

    if artifacts_exist() and not args.force:
        print("Artifacts already exist. Use --force to rebuild.")
        return

    records = fetch_image_records(args.limit)
    if not records:
        raise SystemExit("No images found in database. Run download_data.py first.")

    image_ids = [image_id for image_id, _ in records]

    model, processor, device = load_clip_model()
    print(f"Using device: {device}")

    embeddings = encode_images(records, model, processor, device, args.batch_size)

    print("Computing outlier scores...")
    outlier_scores = compute_outlier_scores(embeddings, settings.outlier_k_neighbors)

    print("Computing UMAP projection...")
    umap_coords = compute_umap_projection(embeddings)

    save_artifacts(embeddings, image_ids, umap_coords, outlier_scores)

    print(
        f"Done. Indexed {len(image_ids)} images.\n"
        f"  embeddings: {settings.embeddings_path}\n"
        f"  umap: {settings.umap_path}\n"
        f"  id map: {settings.image_id_map_path}"
    )


if __name__ == "__main__":
    main()
