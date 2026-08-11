interface BackendStatusBannerProps {
  visible: boolean;
}

export function BackendStatusBanner({ visible }: BackendStatusBannerProps) {
  if (!visible) {
    return null;
  }

  return (
    <div className="backend-status-banner" role="alert" aria-live="polite">
      <div className="backend-status-banner-inner">
        <span className="backend-status-banner-icon" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="12" cy="12" r="9" />
            <path d="M12 8v5" strokeLinecap="round" />
            <path d="M12 16h.01" strokeLinecap="round" />
          </svg>
        </span>
        <div>
          <p className="backend-status-banner-title">Backend unavailable</p>
          <p className="backend-status-banner-text">
            The API is not responding. Start the backend with{" "}
            <code>uvicorn app.main:app --reload --port 8000</code>, then this banner will
            disappear automatically.
          </p>
        </div>
      </div>
    </div>
  );
}
