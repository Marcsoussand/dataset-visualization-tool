import type {
  DatasetStats,
  ImageDetail,
  OutliersResponse,
  PaginatedImages,
  SearchResponse,
} from "../types/api";

const API_BASE = "/api";

async function request<T>(path: string, signal?: AbortSignal): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, { signal });
  if (!response.ok) {
    let message = `Request failed: ${response.status}`;
    try {
      const payload = await response.json();
      if (typeof payload.detail === "string") {
        message = payload.detail;
      }
    } catch {
      // Keep default message when body is not JSON.
    }
    throw new Error(message);
  }
  return response.json() as Promise<T>;
}

export function browseImages(page: number, limit: number) {
  return request<PaginatedImages>(
    `/images?page=${page}&limit=${limit}`,
  );
}

export function getImageDetail(imageId: number) {
  return request<ImageDetail>(`/images/${imageId}`);
}

export function semanticSearch(query: string, limit: number, signal?: AbortSignal) {
  const params = new URLSearchParams({ q: query, limit: String(limit) });
  return request<SearchResponse>(`/search/semantic?${params.toString()}`, signal);
}

export function getOutliers(limit: number) {
  return request<OutliersResponse>(`/outliers?limit=${limit}`);
}

export function getStats() {
  return request<DatasetStats>("/images/stats");
}

export function imageSrc(imageUrl: string) {
  return imageUrl.startsWith("http") ? imageUrl : imageUrl;
}
