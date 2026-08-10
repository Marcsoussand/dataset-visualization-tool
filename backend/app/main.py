from contextlib import asynccontextmanager
import logging

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.export import router as export_router
from app.api.filters import router as filters_router
from app.api.health import router as health_router
from app.api.images import router as images_router
from app.api.projection import router as projection_router
from app.api.search import router as search_router
from app.config import settings
from app.services.clip_encoder import clip_text_encoder
from app.services.index_loader import get_embedding_index

logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(_: FastAPI):
    try:
        get_embedding_index()
    except FileNotFoundError:
        pass

    try:
        clip_text_encoder.preload()
    except Exception as error:
        logger.warning("CLIP preload skipped: %s", error)

    yield


app = FastAPI(title=settings.app_name, lifespan=lifespan)  # API entrypoint

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(export_router, prefix=settings.api_prefix)
app.include_router(filters_router, prefix=settings.api_prefix)
app.include_router(health_router, prefix=settings.api_prefix)
app.include_router(images_router, prefix=settings.api_prefix)
app.include_router(search_router, prefix=settings.api_prefix)
app.include_router(projection_router, prefix=settings.api_prefix)


@app.get("/")
def root() -> dict[str, str]:
    return {"message": settings.app_name}
