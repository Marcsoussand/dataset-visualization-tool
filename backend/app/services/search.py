from __future__ import annotations

from app.services.clip_encoder import clip_text_encoder
from app.services.index_loader import get_embedding_index

CANDIDATES_PER_TAG = 400


def search_by_tags(tags: list[str]) -> list[tuple[int, float]]:
    cleaned_tags = [tag.strip() for tag in tags if tag.strip()]
    if not cleaned_tags:
        return []

    index = get_embedding_index()
    per_tag_results: list[dict[int, float]] = []

    for tag in cleaned_tags:
        embedding = clip_text_encoder.encode(tag)
        matches = index.search(embedding, limit=CANDIDATES_PER_TAG)
        per_tag_results.append(dict(matches))

    if len(per_tag_results) == 1:
        ranked = per_tag_results[0]
    else:
        common_ids = set.intersection(*(set(results.keys()) for results in per_tag_results))
        ranked = {
            image_id: sum(results[image_id] for results in per_tag_results) / len(per_tag_results)
            for image_id in common_ids
        }

    return sorted(ranked.items(), key=lambda item: item[1], reverse=True)
