import { useCallback, useEffect, useMemo, useRef, useState, type WheelEvent } from "react";
import { useNavigate } from "react-router-dom";
import { API_ORIGIN } from "../api/client";
import { useTheme } from "../hooks/useTheme";
import { readThemeColor } from "../theme";
import type { ProjectionItem } from "../types/api";

interface EmbeddingScatterProps {
  points: ProjectionItem[];
  highlightedIds: Set<number>;
  linkState: Record<string, unknown>;
}

interface ViewTransform {
  scale: number;
  offsetX: number;
  offsetY: number;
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
const THUMBNAIL_START_SCALE = 2;
const THUMBNAIL_FULL_SCALE = 4.5;
const MAX_THUMBNAILS = 180;

function computeBounds(points: ProjectionItem[]): Bounds {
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
  transform: ViewTransform,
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

function isInViewport(x: number, y: number, width: number, height: number, margin = 80) {
  return x >= -margin && x <= width + margin && y >= -margin && y <= height + margin;
}

function imageUrlForId(imageId: number) {
  return `${API_ORIGIN}/api/images/${imageId}/file`;
}

export function EmbeddingScatter({
  points,
  highlightedIds,
  linkState,
}: EmbeddingScatterProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const imageCacheRef = useRef<Map<number, HTMLImageElement>>(new Map());
  const loadingImagesRef = useRef<Set<number>>(new Set());
  const animationFrameRef = useRef<number | null>(null);
  const navigate = useNavigate();
  const { theme } = useTheme();

  const [transform, setTransform] = useState<ViewTransform>({
    scale: 1,
    offsetX: 0,
    offsetY: 0,
  });
  const [hoveredId, setHoveredId] = useState<number | null>(null);
  const [renderTick, setRenderTick] = useState(0);
  const dragState = useRef<{ startX: number; startY: number; originX: number; originY: number } | null>(
    null,
  );

  const bounds = useMemo(() => computeBounds(points), [points]);
  const highlightedCount = highlightedIds.size;
  const blend = thumbnailBlend(transform.scale);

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

      const thumbnailCandidates = visiblePoints
        .slice()
        .sort((left, right) => {
          const leftHighlighted = highlightedIds.has(left.point.image_id) ? 1 : 0;
          const rightHighlighted = highlightedIds.has(right.point.image_id) ? 1 : 0;
          return rightHighlighted - leftHighlighted;
        })
        .slice(0, MAX_THUMBNAILS);

      if (blend > 0) {
        for (const entry of thumbnailCandidates) {
          requestImage(entry.point.image_id);
        }
      }

      for (const { point, x, y } of visiblePoints) {
        const isHighlighted = highlightedIds.has(point.image_id);
        const isHovered = hoveredId === point.image_id;
        const radius =
          POINT_RADIUS + blend * (THUMBNAIL_SIZE / 2 - POINT_RADIUS) + (isHovered ? 2 : 0);
        const cachedImage = imageCacheRef.current.get(point.image_id);
        const canDrawThumbnail = blend > 0.15 && cachedImage?.complete;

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
  }, [blend, getProjectedPoints, highlightedIds, hoveredId, renderTick, requestImage, theme]);

  function findNearestPoint(clientX: number, clientY: number): number | null {
    const canvas = canvasRef.current;
    if (!canvas) {
      return null;
    }

    const rect = canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    const hitRadius = POINT_RADIUS + blend * (THUMBNAIL_SIZE / 2 - POINT_RADIUS) + 6;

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

  function handleWheel(event: WheelEvent<HTMLCanvasElement>) {
    event.preventDefault();
    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }

    const rect = canvas.getBoundingClientRect();
    const cursorX = event.clientX - rect.left;
    const cursorY = event.clientY - rect.top;
    const zoomFactor = event.deltaY > 0 ? 0.9 : 1.1;

    setTransform((current) => {
      const nextScale = Math.min(Math.max(current.scale * zoomFactor, 0.5), 10);
      const scaleRatio = nextScale / current.scale;
      return {
        scale: nextScale,
        offsetX: cursorX - (cursorX - current.offsetX) * scaleRatio,
        offsetY: cursorY - (cursorY - current.offsetY) * scaleRatio,
      };
    });
  }

  const zoomLabel =
    blend >= 1
      ? "Thumbnail view"
      : blend > 0
        ? "Mixed view"
        : "Overview";

  return (
    <div className="scatter-panel">
      <div className="scatter-toolbar">
        <p>
          {highlightedCount > 0
            ? `${highlightedCount.toLocaleString()} search matches highlighted · ${zoomLabel}`
            : `${zoomLabel} · zoom ${transform.scale.toFixed(1)}x`}
        </p>
        <button
          type="button"
          className="secondary-button"
          onClick={() => setTransform({ scale: 1, offsetX: 0, offsetY: 0 })}
        >
          Reset view
        </button>
      </div>

      <canvas
        ref={canvasRef}
        className="scatter-canvas"
        onWheel={handleWheel}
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

          if (!dragState.current) {
            return;
          }

          const deltaX = event.clientX - dragState.current.startX;
          const deltaY = event.clientY - dragState.current.startY;
          setTransform((current) => ({
            ...current,
            offsetX: dragState.current!.originX + deltaX,
            offsetY: dragState.current!.originY + deltaY,
          }));
        }}
        onMouseUp={() => {
          dragState.current = null;
        }}
        onMouseLeave={() => {
          dragState.current = null;
          setHoveredId(null);
        }}
        onClick={(event) => {
          const imageId = findNearestPoint(event.clientX, event.clientY);
          if (imageId !== null) {
            navigate(`/images/${imageId}`, { state: linkState });
          }
        }}
      />

      <p className="scatter-hint">
        Scroll to zoom in until thumbnails appear, drag to pan, and click a point to open detail.
      </p>
    </div>
  );
}
