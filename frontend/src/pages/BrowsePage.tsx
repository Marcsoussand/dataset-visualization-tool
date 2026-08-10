import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { browseImages } from "../api/client";
import { ImageCard } from "../components/ImageCard";
import { Pagination } from "../components/Pagination";
import type { PaginatedImages } from "../types/api";

const PAGE_SIZE = 24;

export function BrowsePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const page = Number(searchParams.get("page") ?? "1");
  const [data, setData] = useState<PaginatedImages | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    setError(null);
    browseImages(page, PAGE_SIZE)
      .then(setData)
      .catch((fetchError: Error) => setError(fetchError.message))
      .finally(() => setLoading(false));
  }, [page]);

  function handlePageChange(nextPage: number) {
    setSearchParams({ page: String(nextPage) });
  }

  if (loading) {
    return <p className="status-message">Loading images...</p>;
  }

  if (error) {
    return <p className="status-message error">Failed to load images: {error}</p>;
  }

  if (!data) {
    return null;
  }

  return (
    <section>
      <div className="page-heading">
        <h2>Browse dataset</h2>
        <p>Explore Flickr8k samples with pagination.</p>
      </div>

      <div className="image-grid">
        {data.items.map((item) => (
          <ImageCard
            key={item.id}
            id={item.id}
            imageUrl={item.image_url}
            previewCaption={item.preview_caption}
            meta={`${item.width}×${item.height} · ${item.split}`}
            linkState={{ browsePage: page, browseLimit: PAGE_SIZE, imageIds: data.items.map((entry) => entry.id) }}
          />
        ))}
      </div>

      <Pagination
        page={data.page}
        totalPages={data.total_pages}
        onPageChange={handlePageChange}
      />
    </section>
  );
}
