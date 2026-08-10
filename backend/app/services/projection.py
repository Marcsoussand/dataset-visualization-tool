from __future__ import annotations

import numpy as np


def compute_umap_projection(embeddings: np.ndarray, random_state: int = 42) -> np.ndarray:
    import umap

    reducer = umap.UMAP(
        n_components=2,
        n_neighbors=15,
        min_dist=0.1,
        metric="cosine",
        random_state=random_state,
    )
    return reducer.fit_transform(embeddings).astype(np.float32)
