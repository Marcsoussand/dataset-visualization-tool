import sqlite3
from pathlib import Path

SCHEMA_SQL = """
CREATE TABLE IF NOT EXISTS images (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    filename TEXT NOT NULL UNIQUE,
    width INTEGER NOT NULL,
    height INTEGER NOT NULL,
    file_size INTEGER NOT NULL,
    split TEXT NOT NULL,
    outlier_score REAL
);

CREATE TABLE IF NOT EXISTS captions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    image_id INTEGER NOT NULL,
    caption_index INTEGER NOT NULL,
    text TEXT NOT NULL,
    FOREIGN KEY (image_id) REFERENCES images(id),
    UNIQUE (image_id, caption_index)
);

CREATE INDEX IF NOT EXISTS idx_captions_image_id ON captions(image_id);
"""


def connect(database_path: Path) -> sqlite3.Connection:
    database_path.parent.mkdir(parents=True, exist_ok=True)
    connection = sqlite3.connect(database_path)
    connection.row_factory = sqlite3.Row
    connection.execute("PRAGMA foreign_keys = ON")
    return connection


def init_db(database_path: Path) -> None:
    with connect(database_path) as connection:
        connection.executescript(SCHEMA_SQL)
        connection.commit()


def get_stats(database_path: Path) -> dict[str, int]:
    with connect(database_path) as connection:
        image_count = connection.execute("SELECT COUNT(*) FROM images").fetchone()[0]
        caption_count = connection.execute("SELECT COUNT(*) FROM captions").fetchone()[0]
    return {"images": image_count, "captions": caption_count}
