from __future__ import annotations

import re
import sqlite3
from collections import Counter

from app.config import settings
from app.db.schema import connect

STOPWORDS = {
    "a", "an", "the", "and", "or", "in", "on", "at", "to", "for", "of", "with",
    "is", "are", "was", "were", "be", "been", "being", "have", "has", "had",
    "do", "does", "did", "will", "would", "could", "should", "may", "might",
    "that", "this", "these", "those", "it", "its", "as", "by", "from", "up",
    "about", "into", "through", "during", "before", "after", "above", "below",
    "between", "under", "again", "further", "then", "once", "here", "there",
    "when", "where", "why", "how", "all", "each", "few", "more", "most",
    "other", "some", "such", "no", "nor", "not", "only", "own", "same", "so",
    "than", "too", "very", "can", "just", "don", "now", "he", "she", "they",
    "them", "his", "her", "their", "what", "which", "who", "whom", "while",
    "am", "i", "you", "we", "me", "my", "your", "our", "us", "him", "two",
    "three", "one", "also", "out", "off", "over", "any", "both", "but",
}

WORD_PATTERN = re.compile(r"[a-z]+")


def get_suggested_keywords(limit: int = 20) -> list[str]:
    with connect(settings.database_path) as connection:
        rows = connection.execute("SELECT text FROM captions").fetchall()

    counter: Counter[str] = Counter()
    for row in rows:
        words = WORD_PATTERN.findall(row["text"].lower())
        counter.update(word for word in words if word not in STOPWORDS and len(word) > 2)

    return [word for word, _ in counter.most_common(limit)]


def get_available_splits() -> list[str]:
    with connect(settings.database_path) as connection:
        rows = connection.execute(
            "SELECT DISTINCT split FROM images ORDER BY split"
        ).fetchall()
    return [row["split"] for row in rows]
