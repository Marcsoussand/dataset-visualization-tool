const SKELETON_COUNT = 8;

export function ImageGridSkeleton() {
  return (
    <div className="image-grid skeleton-grid" aria-hidden="true">
      {Array.from({ length: SKELETON_COUNT }, (_, index) => (
        <div key={index} className="skeleton-card">
          <div className="skeleton-media shimmer" />
          <div className="skeleton-body">
            <div className="skeleton-line shimmer" />
            <div className="skeleton-line shimmer skeleton-line-short" />
            <div className="skeleton-badges">
              <div className="skeleton-badge shimmer" />
              <div className="skeleton-badge shimmer" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
