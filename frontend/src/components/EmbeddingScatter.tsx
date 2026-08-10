import { useEffect, useMemo, useRef, useState, type WheelEvent } from "react";
import { useNavigate } from "react-router-dom";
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

const POINT_RADIUS = 3;
const HIT_RADIUS = 8;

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

export function EmbeddingScatter({
  points,
  highlightedIds,
  linkState,
}: EmbeddingScatterProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const navigate = useNavigate();
  const [transform, setTransform] = useState<ViewTransform>({
    scale: 1,
    offsetX: 0,
    offsetY: 0,
  });
  const [hoveredId, setHoveredId] = useState<number | null>(null);
  const dragState = useRef<{ startX: number; startY: number; originX: number; originY: number } | null>(
    null,
  );

  const bounds = useMemo(() => computeBounds(points), [points]);
  const highlightedCount = highlightedIds.size;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }

    const context = canvas.getContext("2d");
    if (!context) {
      return;
    }

    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    canvas.width = width;
    canvas.height = height;

    context.clearRect(0, 0, width, height);
    context.fillStyle = "#f8fafc";
    context.fillRect(0, 0, width, height);

    for (const point of points) {
      const projected = projectPoint(point, bounds, width, height, transform);
      const isHighlighted = highlightedIds.has(point.image_id);
      const isHovered = hoveredId === point.image_id;

      context.beginPath();
      context.arc(projected.x, projected.y, isHovered ? POINT_RADIUS + 1.5 : POINT_RADIUS, 0, Math.PI * 2);
      context.fillStyle = isHighlighted ? "#1f2eb8" : "#94a3b8";
      context.globalAlpha = isHighlighted ? 0.95 : 0.45;
      context.fill();
    }

    context.globalAlpha = 1;
  }, [bounds, highlightedIds, hoveredId, points, transform]);

  function findNearestPoint(clientX: number, clientY: number): number | null {
    const canvas = canvasRef.current;
    if (!canvas) {
      return null;
    }

    const rect = canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;

    let nearestId: number | null = null;
    let nearestDistance = Number.POSITIVE_INFINITY;

    for (const point of points) {
      const projected = projectPoint(point, bounds, canvas.clientWidth, canvas.clientHeight, transform);
      const distance = Math.hypot(projected.x - x, projected.y - y);
      if (distance <= HIT_RADIUS && distance < nearestDistance) {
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
      const nextScale = Math.min(Math.max(current.scale * zoomFactor, 0.5), 6);
      const scaleRatio = nextScale / current.scale;
      return {
        scale: nextScale,
        offsetX: cursorX - (cursorX - current.offsetX) * scaleRatio,
        offsetY: cursorY - (cursorY - current.offsetY) * scaleRatio,
      };
    });
  }

  return (
    <div className="scatter-panel">
      <div className="scatter-toolbar">
        <p>
          {highlightedCount > 0
            ? `${highlightedCount.toLocaleString()} search matches highlighted`
            : "Embedding space overview"}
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
        Scroll to zoom, drag to pan, click a point to open the image detail.
      </p>
    </div>
  );
}
