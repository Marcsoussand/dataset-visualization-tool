import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  exploreDataset,
  getFilters,
  getProjection,
  getSearchMatches,
} from "../api/client";
import { AdvancedPagination } from "../components/AdvancedPagination";
import { EmbeddingScatter } from "../components/EmbeddingScatter";
import { FilterSidebar } from "../components/FilterSidebar";
import { ImageCard } from "../components/ImageCard";
import { SearchBar } from "../components/SearchBar";
import type {
  ExploreResponse,
  ExploreState,
  FiltersResponse,
  ProjectionItem,
  SortOption,
  SplitFilter,
  ViewMode,
} from "../types/api";

const PAGE_SIZE = 24;

function parseTags(raw: string | null): string[] {
  if (!raw) {
    return [];
  }
  return raw
    .split(",")
    .map((tag) => tag.trim().toLowerCase())
    .filter(Boolean)
    .filter((tag, index, array) => array.indexOf(tag) === index);
}

function parseSort(raw: string | null): SortOption {
  if (raw === "outlier_desc" || raw === "outlier_asc") {
    return raw;
  }
  return "default";
}

function parseSplit(raw: string | null): SplitFilter {
  if (raw === "train" || raw === "validation" || raw === "test") {
    return raw;
  }
  return "all";
}

function parseView(raw: string | null): ViewMode {
  return raw === "map" ? "map" : "grid";
}

function buildSearchParams(state: ExploreState & { view: ViewMode }) {
  const params: Record<string, string> = {
    page: String(state.page),
    sort: state.sort,
    split: state.split,
    view: state.view,
  };
  if (state.tags.length > 0) {
    params.tags = state.tags.join(",");
  }
  return params;
}

export function ExplorePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [filters, setFilters] = useState<FiltersResponse | null>(null);
  const [data, setData] = useState<ExploreResponse | null>(null);
  const [projectionPoints, setProjectionPoints] = useState<ProjectionItem[]>([]);
  const [highlightedIds, setHighlightedIds] = useState<number[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [mapError, setMapError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const exploreState = useMemo(
    () => ({
      page: Math.max(1, Number(searchParams.get("page") ?? "1")),
      sort: parseSort(searchParams.get("sort")),
      split: parseSplit(searchParams.get("split")),
      tags: parseTags(searchParams.get("tags")),
      view: parseView(searchParams.get("view")),
    }),
    [searchParams],
  );

  useEffect(() => {
    getFilters().then(setFilters).catch(() => setFilters(null));
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);

    exploreDataset({
      page: exploreState.page,
      limit: PAGE_SIZE,
      sort: exploreState.sort,
      split: exploreState.split,
      tags: exploreState.tags,
      signal: controller.signal,
    })
      .then(setData)
      .catch((fetchError: Error) => {
        if (fetchError.name !== "AbortError") {
          setError(fetchError.message);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });

    return () => controller.abort();
  }, [exploreState.page, exploreState.sort, exploreState.split, exploreState.tags]);

  useEffect(() => {
    if (exploreState.view !== "map") {
      return;
    }

    const controller = new AbortController();
    setMapError(null);
    getProjection(controller.signal)
      .then((response) => setProjectionPoints(response.items))
      .catch((fetchError: Error) => {
        if (fetchError.name !== "AbortError") {
          setMapError(fetchError.message);
        }
      });

    return () => controller.abort();
  }, [exploreState.view]);

  useEffect(() => {
    if (exploreState.tags.length === 0) {
      setHighlightedIds([]);
      return;
    }

    const controller = new AbortController();
    getSearchMatches(exploreState.tags, controller.signal)
      .then((response) => setHighlightedIds(response.image_ids))
      .catch(() => setHighlightedIds([]));

    return () => controller.abort();
  }, [exploreState.tags]);

  function updateState(partial: Partial<ExploreState & { view: ViewMode }>) {
    const shouldResetPage =
      partial.page === undefined &&
      (partial.tags !== undefined || partial.sort !== undefined || partial.split !== undefined);

    const nextState = {
      ...exploreState,
      ...partial,
      page: shouldResetPage ? 1 : (partial.page ?? exploreState.page),
    };
    setSearchParams(buildSearchParams(nextState));
  }

  function handleAddTag(tag: string) {
    if (exploreState.tags.includes(tag)) {
      return;
    }
    updateState({ tags: [...exploreState.tags, tag], page: 1 });
  }

  function handleRemoveTag(tag: string) {
    updateState({
      tags: exploreState.tags.filter((entry) => entry !== tag),
      page: 1,
    });
  }

  const linkState = {
    imageIds: data?.items.map((item) => item.id) ?? [],
    exploreParams: buildSearchParams(exploreState),
  };

  const modeLabel =
    exploreState.tags.length > 0
      ? `Search results for ${exploreState.tags.join(" + ")}`
      : "Browse dataset";

  return (
    <section className="explore-page">
      <div className="explore-layout">
        <FilterSidebar
          filters={filters}
          sort={exploreState.sort}
          split={exploreState.split}
          tags={exploreState.tags}
          onSortChange={(sort) => updateState({ sort, page: 1 })}
          onSplitChange={(split) => updateState({ split, page: 1 })}
          onAddTag={handleAddTag}
        />

        <div className="explore-content">
          <div className="page-heading explore-heading">
            <div>
              <h2>Explore</h2>
              <p>{modeLabel}</p>
            </div>
            <div className="view-toggle">
              <button
                type="button"
                className={exploreState.view === "grid" ? "active" : ""}
                onClick={() => updateState({ view: "grid" })}
              >
                Grid
              </button>
              <button
                type="button"
                className={exploreState.view === "map" ? "active" : ""}
                onClick={() => updateState({ view: "map" })}
              >
                Map
              </button>
            </div>
          </div>

          <SearchBar
            tags={exploreState.tags}
            onAddTag={handleAddTag}
            onRemoveTag={handleRemoveTag}
            onClearTags={() => updateState({ tags: [], page: 1 })}
          />

          {loading && exploreState.view === "grid" && (
            <p className="status-message">Loading images...</p>
          )}
          {error && exploreState.view === "grid" && (
            <p className="status-message error">{error}</p>
          )}
          {mapError && exploreState.view === "map" && (
            <p className="status-message error">{mapError}</p>
          )}

          {exploreState.view === "map" && !mapError && projectionPoints.length > 0 && (
            <EmbeddingScatter
              points={projectionPoints}
              highlightedIds={new Set(highlightedIds)}
              linkState={linkState}
            />
          )}

          {exploreState.view === "grid" && !loading && !error && data && (
            <>
              <p className="results-summary">
                Showing {data.items.length} of {data.total.toLocaleString()} images
              </p>

              <div className="image-grid">
                {data.items.map((item) => (
                  <ImageCard
                    key={item.id}
                    id={item.id}
                    imageUrl={item.image_url}
                    previewCaption={item.preview_caption}
                    score={item.score ?? undefined}
                    meta={[
                      `${item.width}×${item.height}`,
                      item.split,
                      item.outlier_score != null
                        ? `isolation ${item.outlier_score.toFixed(3)}`
                        : null,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                    linkState={linkState}
                  />
                ))}
              </div>

              <AdvancedPagination
                page={data.page}
                totalPages={data.total_pages}
                onPageChange={(page) => updateState({ page })}
              />
            </>
          )}
        </div>
      </div>
    </section>
  );
}
