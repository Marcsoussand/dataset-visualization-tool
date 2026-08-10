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
}

export interface PaginatedImages {
  items: ImageSummary[];
  page: number;
  limit: number;
  total: number;
  total_pages: number;
}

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

export interface SearchResultItem {
  image_id: number;
  score: number;
  image_url: string;
  preview_caption: string | null;
  filename: string;
  width: number;
  height: number;
}

export interface SearchResponse {
  query: string;
  results: SearchResultItem[];
}

export interface OutlierItem {
  id: number;
  filename: string;
  width: number;
  height: number;
  split: string;
  outlier_score: number;
  preview_caption: string | null;
  image_url: string;
}

export interface OutliersResponse {
  items: OutlierItem[];
}

export interface DatasetStats {
  images: number;
  captions: number;
  indexed_images: number;
}
