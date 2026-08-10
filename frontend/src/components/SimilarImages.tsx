import { useEffect, useState } from "react";
import { getSimilarImages } from "../api/client";
import { ImageCard } from "./ImageCard";
import type { ImageSummary } from "../types/api";

interface SimilarImagesProps {
  imageId: number;
  linkState?: Record<string, unknown>;
}

export function SimilarImages({ imageId, linkState }: SimilarImagesProps) {
  const [items, setItems] = useState<ImageSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    setError(null);
    getSimilarImages(imageId)
      .then((response) => setItems(response.items))
      .catch((fetchError: Error) => {
        setItems([]);
        setError(fetchError.message);
      })
      .finally(() => setLoading(false));
  }, [imageId]);

  if (loading) {
    return (
      <section className="similar-images-section">
        <h3>Similar images</h3>
        <p className="similar-images-status">Loading nearest neighbors in CLIP space...</p>
      </section>
    );
  }

  if (error) {
    return (
      <section className="similar-images-section">
        <h3>Similar images</h3>
        <p className="status-message error">{error}</p>
      </section>
    );
  }

  if (items.length === 0) {
    return null;
  }

  return (
    <section className="similar-images-section">
      <div className="similar-images-heading">
        <h3>Similar images</h3>
        <p>Nearest neighbors in CLIP embedding space (cosine similarity).</p>
      </div>
      <div className="similar-images-grid">
        {items.map((item) => (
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
    </section>
  );
}
