import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { API_ORIGIN } from "../api/client";
import { useTheme } from "../hooks/useTheme";
import { readThemeColor } from "../theme";
import type { MapViewTransform, ProjectionItem } from "../types/api";
import { DEFAULT_MAP_TRANSFORM, MAX_MAP_SCALE, MIN_MAP_SCALE } from "../types/api";

interface EmbeddingScatterProps {
  points: ProjectionItem[];
  highlightedIds: Set<number>;
  buildLinkState: (transform: MapViewTransform) => Record<string, unknown>;
  transform: MapViewTransform;
  onTransformCommit: (transform: MapViewTransform) => void;
  showOnlyFiltered: boolean;
  onShowOnlyFilteredChange: (value: boolean) => void;
  hasMapFilter: boolean;
  filteredMatchCount: number;
}

interface Bounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

interface ProjectedPoint {
  point: ProjectionItem;
  x: number;
  y: number;
}

const POINT_RADIUS = 3;
const THUMBNAIL_SIZE = 56;
const THUMBNAIL_SIZE_DEEP = 76;
const THUMBNAIL_START_SCALE = 2;
const THUMBNAIL_FULL_SCALE = 4.5;
const THUMBNAIL_DEEP_SCALE = 9;
const MAX_THUMBNAILS = 200;
const MAX_THUMBNAILS_DEEP = 420;

function computeBounds(points: ProjectionItem[]): Bounds {
  if (points.length === 0) {
    return { minX: 0, maxX: 1, minY: 0, maxY: 1 };
  }

  const xs = points.map((point) => point.x);
  const ys = points.map((point) => point.y);
  return {
    minX: Math.min(...xs),
    maxX: Math.max(...xs),
    minY: Math.min(...ys),
    maxY: Math.max(...ys),
  };
}

function projectPoint(
  point: ProjectionItem,
  bounds: Bounds,
  width: number,
  height: number,
  transform: MapViewTransform,
) {
  const padding = 24;
  const usableWidth = width - padding * 2;
  const usableHeight = height - padding * 2;
  const spanX = bounds.maxX - bounds.minX || 1;
  const spanY = bounds.maxY - bounds.minY || 1;

  const normalizedX = padding + ((point.x - bounds.minX) / spanX) * usableWidth;
  const normalizedY = padding + ((point.y - bounds.minY) / spanY) * usableHeight;

  return {
    x: normalizedX * transform.scale + transform.offsetX,
    y: normalizedY * transform.scale + transform.offsetY,
  };
}

function thumbnailBlend(scale: number) {
  if (scale <= THUMBNAIL_START_SCALE) {
    return 0;
  }
  if (scale >= THUMBNAIL_FULL_SCALE) {
    return 1;
  }
  return (scale - THUMBNAIL_START_SCALE) / (THUMBNAIL_FULL_SCALE - THUMBNAIL_START_SCALE);
}

function thumbnailSizeForScale(scale: number) {
  if (scale < THUMBNAIL_DEEP_SCALE) {
    return THUMBNAIL_SIZE;
  }
  const progress = Math.min(1, (scale - THUMBNAIL_DEEP_SCALE) / 15);
  return THUMBNAIL_SIZE + progress * (THUMBNAIL_SIZE_DEEP - THUMBNAIL_SIZE);
}

function maxThumbnailCount(scale: number) {
  if (scale < THUMBNAIL_START_SCALE) {
    return 0;
  }
  if (scale >= THUMBNAIL_DEEP_SCALE) {
    return MAX_THUMBNAILS_DEEP;
  }
  if (scale >= THUMBNAIL_FULL_SCALE) {
    return MAX_THUMBNAILS + Math.floor((scale - THUMBNAIL_FULL_SCALE) * 35);
  }
  return Math.floor(MAX_THUMBNAILS * 0.55);
}

function gridCellSize(scale: number, thumbnailSize: number) {
  if (scale >= THUMBNAIL_DEEP_SCALE) {
    return thumbnailSize + 8;
  }
  if (scale >= THUMBNAIL_FULL_SCALE) {
    return thumbnailSize;
  }
  return Math.max(12, 28 - scale * 4);
}

function selectSpreadCandidates(
  visiblePoints: ProjectedPoint[],
  highlightedIds: Set<number>,
  hoveredId: number | null,
  scale: number,
  maxCount: number,
): ProjectedPoint[] {
  if (visiblePoints.length <= maxCount) {
    return visiblePoints;
  }

  const thumbnailSize = thumbnailSizeForScale(scale);
  const cellSize = gridCellSize(scale, thumbnailSize);
  const selected: ProjectedPoint[] = [];
  const selectedIds = new Set<number>();
  const occupiedCells = new Set<string>();

  function tryAdd(entry: ProjectedPoint) {
    if (selectedIds.has(entry.point.image_id) || selected.length >= maxCount) {
      return;
    }
    const cellKey = `${Math.floor(entry.x / cellSize)},${Math.floor(entry.y / cellSize)}`;
    if (occupiedCells.has(cellKey)) {
      return;
    }
    occupiedCells.add(cellKey);
    selectedIds.add(entry.point.image_id);
    selected.push(entry);
  }

  for (const entry of visiblePoints) {
    if (highlightedIds.has(entry.point.image_id)) {
      tryAdd(entry);
    }
  }

  if (hoveredId !== null) {
    const hovered = visiblePoints.find((entry) => entry.point.image_id === hoveredId);
    if (hovered) {
      tryAdd(hovered);
    }
  }

  for (const entry of visiblePoints) {
    tryAdd(entry);
  }

  return selected;
}

function zoomLabel(scale: number, blend: number) {
  if (scale >= THUMBNAIL_DEEP_SCALE && blend >= 0.85) {
    return "Deep zoom";
  }
  if (blend >= 1) {
    return "Thumbnail view";
  }
  if (blend > 0) {
    return "Mixed view";
  }
  if (scale >= 1.4) {
    return "Detail view";
  }
  return "Overview";
}

function isInViewport(x: number, y: number, width: number, height: number, margin = 80) {
  return x >= -margin && x <= width + margin && y >= -margin && y <= height + margin;
}

function imageUrlForId(imageId: number) {
  return `${API_ORIGIN}/api/images/${imageId}/file`;
}

export function EmbeddingScatter({
  points,
  highlightedIds,
  buildLinkState,
  transform: committedTransform,
  onTransformCommit,
  showOnlyFiltered,
  onShowOnlyFilteredChange,
  hasMapFilter,
  filteredMatchCount,
}: EmbeddingScatterProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const imageCacheRef = useRef<Map<number, HTMLImageElement>>(new Map());
  const loadingImagesRef = useRef<Set<number>>(new Set());
  const animationFrameRef = useRef<number | null>(null);
  const navigate = useNavigate();
  const { theme } = useTheme();

  const [transform, setTransform] = useState<MapViewTransform>(committedTransform);
  const transformRef = useRef(transform);
  const [hoveredId, setHoveredId] = useState<number | null>(null);
  const [renderTick, setRenderTick] = useState(0);
  const dragState = useRef<{ startX: number; startY: number; originX: number; originY: number } | null>(
    null,
  );

  useEffect(() => {
    setTransform(committedTransform);
  }, [committedTransform]);

  useEffect(() => {
    transformRef.current = transform;
  }, [transform]);

  const commitTransform = useCallback(
    (nextTransform: MapViewTransform = transformRef.current) => {
      transformRef.current = nextTransform;
      onTransformCommit(nextTransform);
    },
    [onTransformCommit],
  );

  const bounds = useMemo(() => computeBounds(points), [points]);
  const highlightedCount = highlightedIds.size;
  const blend = thumbnailBlend(transform.scale);
  const activeThumbnailSize = thumbnailSizeForScale(transform.scale);
  const thumbnailBudget = maxThumbnailCount(transform.scale);

  const requestImage = useCallback((imageId: number) => {
    if (imageCacheRef.current.has(imageId) || loadingImagesRef.current.has(imageId)) {
      return;
    }

    loadingImagesRef.current.add(imageId);
    const image = new Image();
    image.decoding = "async";
    image.onload = () => {
      imageCacheRef.current.set(imageId, image);
      loadingImagesRef.current.delete(imageId);
      setRenderTick((value) => value + 1);
    };
    image.onerror = () => {
      loadingImagesRef.current.delete(imageId);
    };
    image.src = imageUrlForId(imageId);
  }, []);

  const getProjectedPoints = useCallback((): ProjectedPoint[] => {
    const canvas = canvasRef.current;
    if (!canvas) {
      return [];
    }

    return points.map((point) => ({
      point,
      ...projectPoint(point, bounds, canvas.clientWidth, canvas.clientHeight, transform),
    }));
  }, [bounds, points, transform]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }

    if (animationFrameRef.current !== null) {
      cancelAnimationFrame(animationFrameRef.current);
    }

    animationFrameRef.current = requestAnimationFrame(() => {
      const context = canvas.getContext("2d");
      if (!context) {
        return;
      }

      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      canvas.width = width;
      canvas.height = height;

      const scatterBg = readThemeColor("--color-scatter-bg");
      const scatterPoint = readThemeColor("--color-scatter-point");
      const scatterHighlight = readThemeColor("--color-scatter-point-highlight");
      const scatterStroke = readThemeColor("--color-scatter-stroke");

      context.clearRect(0, 0, width, height);
      context.fillStyle = scatterBg;
      context.fillRect(0, 0, width, height);

      const projectedPoints = getProjectedPoints();
      const visiblePoints = projectedPoints.filter(({ x, y }) => isInViewport(x, y, width, height));

      const thumbnailCandidates = selectSpreadCandidates(
        visiblePoints,
        highlightedIds,
        hoveredId,
        transform.scale,
        thumbnailBudget,
      );
      const thumbnailIds = new Set(thumbnailCandidates.map((entry) => entry.point.image_id));

      if (blend > 0) {
        for (const entry of thumbnailCandidates) {
          requestImage(entry.point.image_id);
        }
      }

      const dotPoints =
        blend >= 0.65
          ? visiblePoints.filter(
              (entry) =>
                thumbnailIds.has(entry.point.image_id) ||
                highlightedIds.has(entry.point.image_id) ||
                entry.point.image_id === hoveredId,
            )
          : visiblePoints;

      const renderOrder =
        blend > 0.15 && hoveredId !== null
          ? [
              ...dotPoints.filter((entry) => entry.point.image_id !== hoveredId),
              ...dotPoints.filter((entry) => entry.point.image_id === hoveredId),
            ]
          : dotPoints;

      for (const { point, x, y } of renderOrder) {
        const isHighlighted = highlightedIds.has(point.image_id);
        const isHovered = hoveredId === point.image_id;
        const isThumbnailCandidate = thumbnailIds.has(point.image_id);
        const radius =
          POINT_RADIUS +
          blend * (activeThumbnailSize / 2 - POINT_RADIUS) +
          (isHovered ? 2 : 0);
        const cachedImage = imageCacheRef.current.get(point.image_id);
        const canDrawThumbnail = blend > 0.15 && isThumbnailCandidate && cachedImage?.complete;

        if (canDrawThumbnail && cachedImage) {
          context.save();
          context.beginPath();
          context.arc(x, y, radius, 0, Math.PI * 2);
          context.closePath();
          context.clip();
          context.drawImage(cachedImage, x - radius, y - radius, radius * 2, radius * 2);
          context.restore();

          context.beginPath();
          context.arc(x, y, radius, 0, Math.PI * 2);
          context.lineWidth = isHighlighted ? 3 : 1.5;
          context.strokeStyle = isHighlighted ? scatterHighlight : scatterStroke;
          context.stroke();
          continue;
        }

        if (blend >= 0.65 && !isHighlighted && !isHovered && !isThumbnailCandidate) {
          continue;
        }

        context.beginPath();
        context.arc(x, y, radius, 0, Math.PI * 2);
        context.fillStyle = isHighlighted ? scatterHighlight : scatterPoint;
        context.globalAlpha = isHighlighted ? 0.95 : 0.45;
        context.fill();
        context.globalAlpha = 1;
      }
    });

    return () => {
      if (animationFrameRef.current !== null) {
        cancelAnimationFrame(animationFrameRef.current);
      }
    };
  }, [
    activeThumbnailSize,
    blend,
    getProjectedPoints,
    highlightedIds,
    hoveredId,
    renderTick,
    requestImage,
    theme,
    thumbnailBudget,
    transform.scale,
  ]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }

    const target = canvas;

    function onWheel(event: WheelEvent) {
      event.preventDefault();

      const rect = target.getBoundingClientRect();
      const cursorX = event.clientX - rect.left;
      const cursorY = event.clientY - rect.top;
      const zoomFactor = event.deltaY > 0 ? 0.9 : 1.1;
      const current = transformRef.current;
      const nextScale = Math.min(Math.max(current.scale * zoomFactor, MIN_MAP_SCALE), MAX_MAP_SCALE);
      const scaleRatio = nextScale / current.scale;
      const next = {
        scale: nextScale,
        offsetX: cursorX - (cursorX - current.offsetX) * scaleRatio,
        offsetY: cursorY - (cursorY - current.offsetY) * scaleRatio,
      };

      transformRef.current = next;
      setTransform(next);
      commitTransform(next);
    }

    target.addEventListener("wheel", onWheel, { passive: false });
    return () => target.removeEventListener("wheel", onWheel);
  }, [commitTransform]);

  useEffect(() => {
    function onWindowMouseUp() {
      if (dragState.current) {
        commitTransform();
      }
      dragState.current = null;
    }

    window.addEventListener("mouseup", onWindowMouseUp);
    return () => window.removeEventListener("mouseup", onWindowMouseUp);
  }, [commitTransform]);

  function findNearestPoint(clientX: number, clientY: number): number | null {
    const canvas = canvasRef.current;
    if (!canvas) {
      return null;
    }

    const rect = canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    const hitRadius =
      POINT_RADIUS + blend * (activeThumbnailSize / 2 - POINT_RADIUS) + 6;

    let nearestId: number | null = null;
    let nearestDistance = Number.POSITIVE_INFINITY;

    for (const { point, x: projectedX, y: projectedY } of getProjectedPoints()) {
      const distance = Math.hypot(projectedX - x, projectedY - y);
      if (distance <= hitRadius && distance < nearestDistance) {
        nearestDistance = distance;
        nearestId = point.image_id;
      }
    }

    return nearestId;
  }

  const currentZoomLabel = zoomLabel(transform.scale, blend);
  const statusLabel =
    highlightedCount > 0
      ? `${highlightedCount.toLocaleString()} matches in current filters · ${currentZoomLabel}`
      : showOnlyFiltered
        ? `${currentZoomLabel} · ${filteredMatchCount.toLocaleString()} matches on map`
        : `${currentZoomLabel} · zoom ${transform.scale.toFixed(1)}x · up to ${thumbnailBudget} previews`;

  return (
    <div className="scatter-panel">
      <div className="scatter-toolbar">
        <p>{statusLabel}</p>
        <div className="scatter-toolbar-actions">
          {hasMapFilter && (
            <button
              type="button"
              className={`secondary-button${showOnlyFiltered ? " active" : ""}`}
              aria-pressed={showOnlyFiltered}
              onClick={() => onShowOnlyFilteredChange(!showOnlyFiltered)}
            >
              Filtered only
            </button>
          )}
          <button
            type="button"
            className="secondary-button"
            onClick={() => {
              setTransform(DEFAULT_MAP_TRANSFORM);
              transformRef.current = DEFAULT_MAP_TRANSFORM;
              commitTransform(DEFAULT_MAP_TRANSFORM);
            }}
          >
            Reset view
          </button>
        </div>
      </div>

      <canvas
        ref={canvasRef}
        className="scatter-canvas"
        onMouseDown={(event) => {
          dragState.current = {
            startX: event.clientX,
            startY: event.clientY,
            originX: transform.offsetX,
            originY: transform.offsetY,
          };
        }}
        onMouseMove={(event) => {
          setHoveredId(findNearestPoint(event.clientX, event.clientY));

          const drag = dragState.current;
          if (!drag) {
            return;
          }

          const deltaX = event.clientX - drag.startX;
          const deltaY = event.clientY - drag.startY;
          setTransform((current) => {
            const next = {
              ...current,
              offsetX: drag.originX + deltaX,
              offsetY: drag.originY + deltaY,
            };
            transformRef.current = next;
            return next;
          });
        }}
        onMouseUp={() => {
          if (dragState.current) {
            commitTransform();
          }
          dragState.current = null;
        }}
        onMouseLeave={() => {
          if (dragState.current) {
            commitTransform();
          }
          dragState.current = null;
          setHoveredId(null);
        }}
        onClick={(event) => {
          const imageId = findNearestPoint(event.clientX, event.clientY);
          if (imageId !== null) {
            const currentTransform = transformRef.current;
            commitTransform(currentTransform);
            navigate(`/images/${imageId}`, { state: buildLinkState(currentTransform) });
          }
        }}
      />

      <p className="scatter-hint">
        Scroll to zoom (up to {MAX_MAP_SCALE}x).{" "}
        {hasMapFilter
          ? "Use Filtered only to hide images outside the current explore filters."
          : "Thumbnails spread across dense regions; use deep zoom to inspect clusters."}
      </p>
    </div>
  );
}
