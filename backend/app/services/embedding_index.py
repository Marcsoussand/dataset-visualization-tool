from __future__ import annotations

import json
from pathlib import Path

import numpy as np


class EmbeddingIndex:
    """Loads precomputed embeddings and supports similarity search."""

    def __init__(
        self,
        embeddings: np.ndarray,
        image_ids: list[int],
        umap_coords: np.ndarray | None = None,
    ) -> None:
        if len(image_ids) != embeddings.shape[0]:
            raise ValueError("image_ids length must match embeddings row count")

        norms = np.linalg.norm(embeddings, axis=1, keepdims=True)
        norms = np.where(norms == 0, 1.0, norms)
        self._embeddings = (embeddings / norms).astype(np.float32)
        self._image_ids = image_ids
        self._umap_coords = umap_coords

    @classmethod
    def from_artifacts(
        cls,
        embeddings_path: Path,
        image_id_map_path: Path,
        umap_path: Path | None = None,
    ) -> "EmbeddingIndex":
        embeddings = np.load(embeddings_path)
        image_ids = json.loads(image_id_map_path.read_text(encoding="utf-8"))
        umap_coords = np.load(umap_path) if umap_path and umap_path.exists() else None
        return cls(embeddings, image_ids, umap_coords)

    @property
    def image_ids(self) -> list[int]:
        return self._image_ids

    @property
    def umap_coords(self) -> np.ndarray | None:
        return self._umap_coords

    def search(self, query_embedding: np.ndarray, limit: int = 20) -> list[tuple[int, float]]:
        query = query_embedding.astype(np.float32)
        query_norm = np.linalg.norm(query)
        if query_norm == 0:
            return []
        query = query / query_norm

        scores = self._embeddings @ query
        if limit >= len(scores):
            ranked_indices = np.argsort(scores)[::-1]
        else:
            ranked_indices = np.argpartition(scores, -limit)[-limit:]
            ranked_indices = ranked_indices[np.argsort(scores[ranked_indices])[::-1]]

        return [(self._image_ids[index], float(scores[index])) for index in ranked_indices]

    def get_coords(self, image_id: int) -> tuple[float, float] | None:
        if self._umap_coords is None:
            return None
        try:
            index = self._image_ids.index(image_id)
        except ValueError:
            return None
        x_coord, y_coord = self._umap_coords[index]
        return float(x_coord), float(y_coord)

    def get_embedding(self, image_id: int) -> np.ndarray | None:
        try:
            index = self._image_ids.index(image_id)
        except ValueError:
            return None
        return self._embeddings[index]

    def similar_images(self, image_id: int, limit: int = 12) -> list[tuple[int, float]]:
        embedding = self.get_embedding(image_id)
        if embedding is None:
            return []

        matches = self.search(embedding, limit=limit + 1)
        return [(match_id, score) for match_id, score in matches if match_id != image_id][:limit]
