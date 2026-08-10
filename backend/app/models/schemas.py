from pydantic import BaseModel, Field


class CaptionOut(BaseModel):
    caption_index: int
    text: str


class ImageSummary(BaseModel):
    id: int
    filename: str
    width: int
    height: int
    split: str
    preview_caption: str | None = None
    image_url: str
    outlier_score: float | None = None
    score: float | None = None


class PaginatedImages(BaseModel):
    items: list[ImageSummary]
    page: int
    limit: int
    total: int
    total_pages: int
    mode: str = "browse"


class PaginatedSearchResponse(BaseModel):
    tags: list[str]
    items: list[ImageSummary]
    page: int
    limit: int
    total: int
    total_pages: int
    mode: str = "search"


class FiltersResponse(BaseModel):
    splits: list[str]
    suggested_keywords: list[str]
    sort_options: list[str]


class ProjectionPoint(BaseModel):
    x: float
    y: float


class ImageDetail(BaseModel):
    id: int
    filename: str
    width: int
    height: int
    file_size: int
    split: str
    outlier_score: float | None = None
    captions: list[CaptionOut]
    image_url: str
    projection: ProjectionPoint | None = None


class SearchResultItem(BaseModel):
    image_id: int
    score: float
    image_url: str
    preview_caption: str | None = None
    filename: str
    width: int
    height: int


class SearchResponse(BaseModel):
    query: str
    results: list[SearchResultItem]


class OutlierItem(BaseModel):
    id: int
    filename: str
    width: int
    height: int
    split: str
    outlier_score: float
    preview_caption: str | None = None
    image_url: str


class OutliersResponse(BaseModel):
    items: list[OutlierItem]


class SearchMatchesResponse(BaseModel):
    tags: list[str]
    image_ids: list[int]
    total: int


class ProjectionItem(BaseModel):
    image_id: int
    x: float
    y: float


class ProjectionResponse(BaseModel):
    items: list[ProjectionItem]
    total: int


class DatasetStats(BaseModel):
    images: int
    captions: int
    indexed_images: int = Field(description="Number of images with precomputed embeddings")


class SimilarImagesResponse(BaseModel):
    source_image_id: int
    items: list[ImageSummary]
