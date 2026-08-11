import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  exploreDataset,
  getFilters,
  getProjection,
  getFilterMatches,
} from "../api/client";
import { AdvancedPagination } from "../components/AdvancedPagination";
import { EmbeddingScatter } from "../components/EmbeddingScatter";
import { EmptyState } from "../components/EmptyState";
import { ExportButtons } from "../components/ExportButtons";
import { FilterSidebar } from "../components/FilterSidebar";
import { ImageCard } from "../components/ImageCard";
import { ImageGridSkeleton } from "../components/ImageGridSkeleton";
import { SearchBar } from "../components/SearchBar";
import type {
  ExploreResponse,
  ExploreState,
  FiltersResponse,
  MapViewTransform,
  ProjectionItem,
  SortOption,
  SplitFilter,
  ViewMode,
} from "../types/api";
import { DEFAULT_MAP_TRANSFORM, MAX_MAP_SCALE, MIN_MAP_SCALE } from "../types/api";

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

function parseMapTransform(searchParams: URLSearchParams): MapViewTransform {
  const scale = Number(searchParams.get("ms") ?? "1");
  const offsetX = Number(searchParams.get("mx") ?? "0");
  const offsetY = Number(searchParams.get("my") ?? "0");

  if (!Number.isFinite(scale) || !Number.isFinite(offsetX) || !Number.isFinite(offsetY)) {
    return DEFAULT_MAP_TRANSFORM;
  }

  return {
    scale: Math.min(Math.max(scale, MIN_MAP_SCALE), MAX_MAP_SCALE),
    offsetX,
    offsetY,
  };
}

function parseMapFilteredOnly(
  searchParams: URLSearchParams,
  tags: string[],
  split: SplitFilter,
): boolean {
  const hasMapFilter = tags.length > 0 || split !== "all";
  return hasMapFilter && searchParams.get("mf") === "1";
}

function hasMapFilter(tags: string[], split: SplitFilter): boolean {
  return tags.length > 0 || split !== "all";
}

function buildSearchParams(
  state: ExploreState & { view: ViewMode; mapTransform: MapViewTransform; mapFilteredOnly?: boolean },
) {
  const params: Record<string, string> = {
    page: String(state.page),
    sort: state.sort,
    split: state.split,
    view: state.view,
  };
  if (state.tags.length > 0) {
    params.tags = state.tags.join(",");
  }
  if (state.view === "map") {
    const { scale, offsetX, offsetY } = state.mapTransform;
    if (scale !== 1 || offsetX !== 0 || offsetY !== 0) {
      params.ms = scale.toFixed(2);
      params.mx = String(Math.round(offsetX));
      params.my = String(Math.round(offsetY));
    }
    if (state.mapFilteredOnly && hasMapFilter(state.tags, state.split)) {
      params.mf = "1";
    }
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
    () => {
      const tags = parseTags(searchParams.get("tags"));
      return {
        page: Math.max(1, Number(searchParams.get("page") ?? "1")),
        sort: parseSort(searchParams.get("sort")),
        split: parseSplit(searchParams.get("split")),
        tags,
        view: parseView(searchParams.get("view")),
        mapTransform: parseMapTransform(searchParams),
        mapFilteredOnly: parseMapFilteredOnly(searchParams, tags, parseSplit(searchParams.get("split"))),
      };
    },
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
    if (!hasMapFilter(exploreState.tags, exploreState.split)) {
      setHighlightedIds([]);
      return;
    }

    const controller = new AbortController();
    getFilterMatches(exploreState.tags, exploreState.split, controller.signal)
      .then((response) => setHighlightedIds(response.image_ids))
      .catch(() => setHighlightedIds([]));

    return () => controller.abort();
  }, [exploreState.tags, exploreState.split]);

  function updateState(
    partial: Partial<
      ExploreState & { view: ViewMode; mapTransform: MapViewTransform; mapFilteredOnly: boolean }
    >,
  ) {
    const shouldResetPage =
      partial.page === undefined &&
      (partial.tags !== undefined || partial.sort !== undefined || partial.split !== undefined);

    const nextTags = partial.tags ?? exploreState.tags;
    const nextSplit = partial.split ?? exploreState.split;
    const nextState = {
      ...exploreState,
      ...partial,
      page: shouldResetPage ? 1 : (partial.page ?? exploreState.page),
      mapTransform: partial.mapTransform ?? exploreState.mapTransform,
      mapFilteredOnly: hasMapFilter(nextTags, nextSplit)
        ? (partial.mapFilteredOnly ?? exploreState.mapFilteredOnly)
        : false,
    };
    setSearchParams(buildSearchParams(nextState));
  }

  const commitMapTransform = useCallback(
    (mapTransform: MapViewTransform) => {
      setSearchParams(buildSearchParams({ ...exploreState, mapTransform }), { replace: true });
    },
    [exploreState, setSearchParams],
  );

  const buildLinkState = useCallback(
    (mapTransform: MapViewTransform = exploreState.mapTransform) => ({
      imageIds: data?.items.map((item) => item.id) ?? [],
      exploreParams: buildSearchParams({ ...exploreState, mapTransform }),
    }),
    [data?.items, exploreState],
  );

  const linkState = buildLinkState();

  const highlightedIdSet = useMemo(() => new Set(highlightedIds), [highlightedIds]);

  const mapFilterActive = hasMapFilter(exploreState.tags, exploreState.split);

  const mapPoints = useMemo(() => {
    if (!exploreState.mapFilteredOnly || !mapFilterActive) {
      return projectionPoints;
    }
    return projectionPoints.filter((point) => highlightedIdSet.has(point.image_id));
  }, [
    exploreState.mapFilteredOnly,
    highlightedIdSet,
    mapFilterActive,
    projectionPoints,
  ]);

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

  function clearAllFilters() {
    updateState({ tags: [], split: "all", sort: "default", page: 1 });
  }

  const modeLabel =
    exploreState.tags.length > 0
      ? `Search results for ${exploreState.tags.join(" + ")}`
      : "Browse dataset";

  const hasActiveFilters =
    exploreState.tags.length > 0 ||
    exploreState.split !== "all" ||
    exploreState.sort !== "default";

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
              <p className="page-subtitle">{modeLabel}</p>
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

          <div key={exploreState.view} className="explore-viewport">
            {error && exploreState.view === "grid" && (
              <p className="status-message error">{error}</p>
            )}
            {mapError && exploreState.view === "map" && (
              <p className="status-message error">{mapError}</p>
            )}

            {loading && exploreState.view === "grid" && <ImageGridSkeleton />}

            {exploreState.view === "map" && !loading && !error && data && data.total > 0 && (
              <div className="results-toolbar map-export-toolbar">
                <p className="results-summary">
                  {exploreState.tags.length > 0
                    ? `${data.total.toLocaleString()} search matches in current filters`
                    : `${data.total.toLocaleString()} images in current filters`}
                </p>
                <ExportButtons
                  sort={exploreState.sort}
                  split={exploreState.split}
                  tags={exploreState.tags}
                  total={data.total}
                />
              </div>
            )}

            {exploreState.view === "map" && !mapError && projectionPoints.length > 0 && (
              <EmbeddingScatter
                points={mapPoints}
                highlightedIds={highlightedIdSet}
                buildLinkState={buildLinkState}
                transform={exploreState.mapTransform}
                onTransformCommit={commitMapTransform}
                showOnlyFiltered={exploreState.mapFilteredOnly}
                onShowOnlyFilteredChange={(value) => updateState({ mapFilteredOnly: value })}
                hasMapFilter={mapFilterActive}
                filteredMatchCount={highlightedIds.length}
              />
            )}

            {exploreState.view === "grid" && !loading && !error && data && data.items.length === 0 && (
              <EmptyState
                title="No images found"
                description={
                  exploreState.tags.length > 0
                    ? `No images match "${exploreState.tags.join(" + ")}". Try fewer tags or different concepts.`
                    : "No images match the current filters. Try adjusting split or sort options."
                }
                actionLabel={hasActiveFilters ? "Clear all filters" : undefined}
                onAction={hasActiveFilters ? clearAllFilters : undefined}
              />
            )}

            {exploreState.view === "grid" && !loading && !error && data && data.items.length > 0 && (
              <>
                <div className="results-toolbar">
                  <p className="results-summary">
                    Showing {data.items.length} of {data.total.toLocaleString()} images
                  </p>
                  <ExportButtons
                    sort={exploreState.sort}
                    split={exploreState.split}
                    tags={exploreState.tags}
                    total={data.total}
                  />
                </div>

                <div className="image-grid">
                  {data.items.map((item) => (
                    <ImageCard
                      key={item.id}
                      id={item.id}
                      imageUrl={item.image_url}
                      previewCaption={item.preview_caption}
                      width={item.width}
                      height={item.height}
                      split={item.split}
                      outlierScore={item.outlier_score}
                      score={item.score ?? undefined}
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
      </div>
    </section>
  );
}
