export type SortOption = "default" | "outlier_desc" | "outlier_asc";
export type SplitFilter = "all" | "train" | "validation" | "test";

export interface CaptionOut {
  caption_index: number;
  text: string;
}

export interface ImageSummary {
  id: number;
  filename: string;
  width: number;
  height: number;
  split: string;
  preview_caption: string | null;
  image_url: string;
  outlier_score?: number | null;
  score?: number | null;
}

export interface PaginatedImages {
  items: ImageSummary[];
  page: number;
  limit: number;
  total: number;
  total_pages: number;
  mode: "browse";
}

export interface PaginatedSearchResponse {
  tags: string[];
  items: ImageSummary[];
  page: number;
  limit: number;
  total: number;
  total_pages: number;
  mode: "search";
}

export type ExploreResponse = PaginatedImages | PaginatedSearchResponse;

export interface ProjectionPoint {
  x: number;
  y: number;
}

export interface ImageDetail {
  id: number;
  filename: string;
  width: number;
  height: number;
  file_size: number;
  split: string;
  outlier_score: number | null;
  captions: CaptionOut[];
  image_url: string;
  projection: ProjectionPoint | null;
}

export interface SearchMatchesResponse {
  tags: string[];
  image_ids: number[];
  total: number;
}

export interface ProjectionItem {
  image_id: number;
  x: number;
  y: number;
}

export interface ProjectionResponse {
  items: ProjectionItem[];
  total: number;
}

export type ViewMode = "grid" | "map";

export interface MapViewTransform {
  scale: number;
  offsetX: number;
  offsetY: number;
}

export const DEFAULT_MAP_TRANSFORM: MapViewTransform = {
  scale: 1,
  offsetX: 0,
  offsetY: 0,
};

export const MIN_MAP_SCALE = 0.5;
export const MAX_MAP_SCALE = 200;

export interface FiltersResponse {
  splits: string[];
  suggested_keywords: string[];
  sort_options: SortOption[];
}

export interface DatasetStats {
  images: number;
  captions: number;
  indexed_images: number;
}

export interface SimilarImagesResponse {
  source_image_id: number;
  items: ImageSummary[];
}

export type ExportFormat = "csv" | "json";

export interface ExploreState {
  page: number;
  sort: SortOption;
  split: SplitFilter;
  tags: string[];
}
