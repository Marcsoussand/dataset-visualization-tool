import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { getImageDetail, imageSrc } from "../api/client";
import { ImageLightbox } from "../components/ImageLightbox";
import { SimilarImages } from "../components/SimilarImages";
import type { ImageDetail } from "../types/api";

interface DetailLocationState {
  imageIds?: number[];
  exploreParams?: Record<string, string>;
}

export function DetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const state = (location.state as DetailLocationState | null) ?? {};
  const imageId = Number(id);

  const [detail, setDetail] = useState<ImageDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [copyFeedback, setCopyFeedback] = useState<string | null>(null);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  const imageIds = state.imageIds ?? [];
  const currentIndex = imageIds.indexOf(imageId);
  const previousId = currentIndex > 0 ? imageIds[currentIndex - 1] : null;
  const nextId =
    currentIndex >= 0 && currentIndex < imageIds.length - 1
      ? imageIds[currentIndex + 1]
      : null;

  useEffect(() => {
    if (!Number.isFinite(imageId)) {
      setError("Invalid image id");
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    getImageDetail(imageId)
      .then(setDetail)
      .catch((fetchError: Error) => setError(fetchError.message))
      .finally(() => setLoading(false));
  }, [imageId]);

  useEffect(() => {
    setLightboxOpen(false);
  }, [imageId]);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (lightboxOpen) {
        return;
      }
      if (event.key === "ArrowLeft" && previousId !== null) {
        navigate(`/images/${previousId}`, { state });
      }
      if (event.key === "ArrowRight" && nextId !== null) {
        navigate(`/images/${nextId}`, { state });
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [lightboxOpen, navigate, nextId, previousId, state]);

  async function copyText(label: string, value: string) {
    await navigator.clipboard.writeText(value);
    setCopyFeedback(`${label} copied`);
    window.setTimeout(() => setCopyFeedback(null), 1500);
  }

  if (loading) {
    return (
      <div className="detail-skeleton">
        <div className="skeleton-toolbar shimmer" />
        <div className="detail-layout">
          <div className="skeleton-detail-image shimmer" />
          <div className="skeleton-detail-info">
            <div className="skeleton-line shimmer" />
            <div className="skeleton-line shimmer skeleton-line-short" />
            <div className="skeleton-line shimmer" />
          </div>
        </div>
      </div>
    );
  }

  if (error || !detail) {
    return <p className="status-message error">{error ?? "Image not found"}</p>;
  }

  const backLink = state.exploreParams
    ? `/?${new URLSearchParams(state.exploreParams).toString()}`
    : "/";

  const imageSource = imageSrc(detail.image_url);

  return (
    <section className="detail-page">
      <div className="detail-toolbar">
        <Link to={backLink} className="text-link">
          ← Back to explore
        </Link>
        <div className="detail-nav">
          {copyFeedback && <span className="copy-feedback">{copyFeedback}</span>}
          <button type="button" disabled={previousId === null} onClick={() => previousId && navigate(`/images/${previousId}`, { state })}>
            Previous
          </button>
          <button type="button" disabled={nextId === null} onClick={() => nextId && navigate(`/images/${nextId}`, { state })}>
            Next
          </button>
        </div>
      </div>

      <div className="detail-layout">
        <div className="detail-image-panel">
          <button
            type="button"
            className="detail-image-trigger"
            onClick={() => setLightboxOpen(true)}
            aria-label="View full size image"
          >
            <img src={imageSource} alt={detail.filename} />
            <span className="detail-image-hint">Click to enlarge</span>
          </button>
        </div>

        <div className="detail-info-panel">
          <h2>{detail.filename}</h2>
          <dl className="metadata-list">
            <div>
              <dt>Image ID</dt>
              <dd>
                {detail.id}
                <button type="button" className="inline-button" onClick={() => copyText("Image ID", String(detail.id))}>
                  Copy
                </button>
              </dd>
            </div>
            <div>
              <dt>Dimensions</dt>
              <dd>
                {detail.width} × {detail.height}
              </dd>
            </div>
            <div>
              <dt>File size</dt>
              <dd>{(detail.file_size / 1024).toFixed(1)} KB</dd>
            </div>
            <div>
              <dt>Split</dt>
              <dd>
                <span className={`meta-badge split-badge split-badge--${detail.split}`}>{detail.split}</span>
              </dd>
            </div>
            {detail.outlier_score !== null && (
              <div>
                <dt>Isolation score</dt>
                <dd>{detail.outlier_score.toFixed(4)}</dd>
              </div>
            )}
            {detail.projection && (
              <div>
                <dt>Projection</dt>
                <dd>
                  x={detail.projection.x.toFixed(2)}, y={detail.projection.y.toFixed(2)}
                </dd>
              </div>
            )}
          </dl>

          <h3>Captions</h3>
          <ul className="caption-list">
            {detail.captions.map((caption) => (
              <li key={caption.caption_index}>
                <span className="caption-index">#{caption.caption_index + 1}</span>
                <p>{caption.text}</p>
                <button
                  type="button"
                  className="inline-button"
                  onClick={() => copyText("Caption", caption.text)}
                >
                  Copy
                </button>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <SimilarImages
        imageId={detail.id}
        linkState={{
          imageIds: state.imageIds ?? [],
          exploreParams: state.exploreParams,
        }}
      />

      {lightboxOpen && (
        <ImageLightbox
          src={imageSource}
          alt={detail.filename}
          onClose={() => setLightboxOpen(false)}
        />
      )}
    </section>
  );
}
