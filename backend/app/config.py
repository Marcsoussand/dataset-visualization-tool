from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8")

    app_name: str = "Dataset Visualization Tool"
    api_prefix: str = "/api"
    cors_origins: list[str] = [
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:5174",
        "http://127.0.0.1:5174",
        "http://localhost:5175",
        "http://127.0.0.1:5175",
    ]

    project_root: Path = Path(__file__).resolve().parents[2]
    data_dir: Path = project_root / "data"
    images_dir: Path = data_dir / "images"
    artifacts_dir: Path = project_root / "artifacts"
    database_path: Path = data_dir / "dataset.db"

    clip_model_name: str = "openai/clip-vit-base-patch32"
    embeddings_path: Path = artifacts_dir / "embeddings.npy"
    umap_path: Path = artifacts_dir / "umap_2d.npy"
    image_id_map_path: Path = artifacts_dir / "image_id_map.json"
    index_metadata_path: Path = artifacts_dir / "index_metadata.json"

    outlier_k_neighbors: int = 10
    embedding_batch_size: int = 32


settings = Settings()
