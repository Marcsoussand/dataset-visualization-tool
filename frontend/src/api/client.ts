import type {
  DatasetStats,
  ExploreResponse,
  FiltersResponse,
  ImageDetail,
  ProjectionResponse,
  SearchMatchesResponse,
  SortOption,
  SplitFilter,
} from "../types/api";

const API_BASE =
  import.meta.env.VITE_API_BASE_URL ??
  (import.meta.env.DEV ? "http://127.0.0.1:8000/api" : "/api");

export const API_ORIGIN =
  import.meta.env.VITE_API_ORIGIN ??
  (import.meta.env.DEV ? "http://127.0.0.1:8000" : "");

async function request<T>(path: string, signal?: AbortSignal): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, { signal });
  const contentType = response.headers.get("content-type") ?? "";

  if (!response.ok) {
    let message = `Request failed: ${response.status}`;
    if (contentType.includes("application/json")) {
      try {
        const payload = await response.json();
        if (typeof payload.detail === "string") {
          message = payload.detail;
        }
      } catch {
        // Keep default message.
      }
    }
    throw new Error(message);
  }

  if (!contentType.includes("application/json")) {
    throw new Error(
      "Backend returned a non-JSON response. Is the API running on port 8000?",
    );
  }

  return response.json() as Promise<T>;
}

export interface ExploreParams {
  page: number;
  limit: number;
  sort: SortOption;
  split: SplitFilter;
  tags: string[];
  signal?: AbortSignal;
}

export function exploreDataset(params: ExploreParams) {
  const { page, limit, sort, split, tags, signal } = params;
  const query = new URLSearchParams({
    page: String(page),
    limit: String(limit),
    sort,
    split,
  });

  if (tags.length > 0) {
    query.set("tags", tags.join(","));
    return request<ExploreResponse>(`/search/semantic?${query.toString()}`, signal);
  }

  return request<ExploreResponse>(`/images?${query.toString()}`, signal);
}

export function getImageDetail(imageId: number) {
  return request<ImageDetail>(`/images/${imageId}`);
}

export function getFilters() {
  return request<FiltersResponse>("/filters");
}

export function getProjection(signal?: AbortSignal) {
  return request<ProjectionResponse>("/projection", signal);
}

export function getSearchMatches(tags: string[], signal?: AbortSignal) {
  const query = new URLSearchParams({ tags: tags.join(",") });
  return request<SearchMatchesResponse>(`/search/semantic/matches?${query.toString()}`, signal);
}

export function getStats() {
  return request<DatasetStats>("/images/stats");
}

export function imageSrc(imageUrl: string) {
  if (imageUrl.startsWith("http")) {
    return imageUrl;
  }
  return `${API_ORIGIN}${imageUrl}`;
}
