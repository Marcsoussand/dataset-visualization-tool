import { Link } from "react-router-dom";
import { imageSrc } from "../api/client";

interface ImageCardProps {
  id: number;
  imageUrl: string;
  previewCaption: string | null;
  meta?: string;
  score?: number;
  linkState?: Record<string, unknown>;
}

export function ImageCard({
  id,
  imageUrl,
  previewCaption,
  meta,
  score,
  linkState,
}: ImageCardProps) {
  return (
    <article className="image-card">
      <Link to={`/images/${id}`} state={linkState} className="image-card-link">
        <div className="image-card-media">
          <img src={imageSrc(imageUrl)} alt={previewCaption ?? `Image ${id}`} loading="lazy" />
          {score !== undefined && (
            <span className="score-badge">{score.toFixed(3)}</span>
          )}
        </div>
        <div className="image-card-body">
          <p className="image-card-caption">
            {previewCaption ?? "No caption available"}
          </p>
          {meta && <p className="image-card-meta">{meta}</p>}
        </div>
      </Link>
    </article>
  );
}
