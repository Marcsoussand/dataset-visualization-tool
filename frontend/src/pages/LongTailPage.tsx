import { useEffect, useState } from "react";
import { getOutliers } from "../api/client";
import { ImageCard } from "../components/ImageCard";
import type { OutlierItem } from "../types/api";

const OUTLIER_LIMIT = 48;

export function LongTailPage() {
  const [items, setItems] = useState<OutlierItem[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getOutliers(OUTLIER_LIMIT)
      .then((response) => setItems(response.items))
      .catch((fetchError: Error) => setError(fetchError.message))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <p className="status-message">Loading long-tail examples...</p>;
  }

  if (error) {
    return <p className="status-message error">{error}</p>;
  }

  return (
    <section>
      <div className="page-heading">
        <h2>Long-tail examples</h2>
        <p>
          Images most isolated in embedding space (higher isolation score means
          fewer close neighbors).
        </p>
      </div>

      <div className="image-grid">
        {items.map((item) => (
          <ImageCard
            key={item.id}
            id={item.id}
            imageUrl={item.image_url}
            previewCaption={item.preview_caption}
            score={item.outlier_score}
            meta={`${item.width}×${item.height} · ${item.split}`}
          />
        ))}
      </div>
    </section>
  );
}
