from __future__ import annotations

from app.config import settings
from app.services.embedding_index import EmbeddingIndex

_index: EmbeddingIndex | None = None


def get_embedding_index() -> EmbeddingIndex:
    global _index
    if _index is None:
        if not settings.embeddings_path.exists():
            raise FileNotFoundError(
                f"Embeddings not found at {settings.embeddings_path}. Run build_index.py first."
            )
        _index = EmbeddingIndex.from_artifacts(
            settings.embeddings_path,
            settings.image_id_map_path,
            settings.umap_path,
        )
    return _index
