from __future__ import annotations

import numpy as np
from sklearn.neighbors import NearestNeighbors


def compute_outlier_scores(embeddings: np.ndarray, k_neighbors: int = 10) -> np.ndarray:
    """Return mean distance to k nearest neighbors (higher = more isolated)."""
    if embeddings.shape[0] <= k_neighbors:
        raise ValueError("Need more embeddings than k_neighbors")

    normalized = embeddings.astype(np.float32)
    norms = np.linalg.norm(normalized, axis=1, keepdims=True)
    norms = np.where(norms == 0, 1.0, norms)
    normalized = normalized / norms

    neighbor_model = NearestNeighbors(n_neighbors=k_neighbors + 1, metric="cosine")
    neighbor_model.fit(normalized)
    distances, _ = neighbor_model.kneighbors(normalized)

    # Skip the first neighbor (the point itself, distance ~ 0).
    return distances[:, 1:].mean(axis=1)
