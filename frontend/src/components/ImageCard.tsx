import { useState } from "react";
import { Link } from "react-router-dom";
import { imageSrc } from "../api/client";

interface ImageCardProps {
  id: number;
  imageUrl: string;
  previewCaption: string | null;
  width?: number;
  height?: number;
  split?: string;
  outlierScore?: number | null;
  score?: number;
  linkState?: Record<string, unknown>;
}

function outlierLevel(score: number): "high" | "mid" | "low" {
  if (score >= 0.6) {
    return "high";
  }
  if (score >= 0.35) {
    return "mid";
  }
  return "low";
}

export function ImageCard({
  id,
  imageUrl,
  previewCaption,
  width,
  height,
  split,
  outlierScore,
  score,
  linkState,
}: ImageCardProps) {
  const [loaded, setLoaded] = useState(false);

  return (
    <article className="image-card">
      <Link to={`/images/${id}`} state={linkState} className="image-card-link">
        <div className="image-card-media">
          {!loaded && <div className="image-shimmer shimmer" aria-hidden="true" />}
          <img
            src={imageSrc(imageUrl)}
            alt={previewCaption ?? `Image ${id}`}
            loading="lazy"
            className={loaded ? "loaded" : ""}
            onLoad={() => setLoaded(true)}
          />
          {score !== undefined && (
            <span className="score-badge">Match {score.toFixed(3)}</span>
          )}
        </div>
        <div className="image-card-body">
          <p className="image-card-caption">
            {previewCaption ?? "No caption available"}
          </p>
          <div className="image-card-badges">
            {width != null && height != null && (
              <span className="meta-badge">{width}×{height}</span>
            )}
            {split && (
              <span className={`meta-badge split-badge split-badge--${split}`}>{split}</span>
            )}
            {outlierScore != null && (
              <span className={`meta-badge outlier-badge outlier-badge--${outlierLevel(outlierScore)}`}>
                isolation {outlierScore.toFixed(3)}
              </span>
            )}
          </div>
        </div>
      </Link>
    </article>
  );
}
