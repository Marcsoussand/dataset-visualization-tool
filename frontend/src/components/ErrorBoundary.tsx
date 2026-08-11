import { Component, type ErrorInfo, type ReactNode } from "react";

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = {
    hasError: false,
    error: null,
  };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("Unhandled UI error:", error, info.componentStack);
  }

  private handleRetry = () => {
    this.setState({ hasError: false, error: null });
  };

  private handleReload = () => {
    window.location.reload();
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="app-shell">
        <header className="app-header">
          <div className="header-inner">
            <div>
              <p className="eyebrow">Flickr8k Explorer</p>
              <h1>Dataset Visualization Tool</h1>
            </div>
          </div>
        </header>
        <main className="app-main">
          <section className="app-error-fallback" role="alert">
            <div className="app-error-fallback-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                <path
                  d="M12 9v4M12 17h.01"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>
            <h2>Something went wrong</h2>
            <p>
              The interface hit an unexpected error. You can try again or reload the page to
              recover.
            </p>
            {this.state.error?.message && (
              <details className="app-error-details">
                <summary>Technical details</summary>
                <code>{this.state.error.message}</code>
              </details>
            )}
            <div className="app-error-actions">
              <button type="button" className="btn-primary" onClick={this.handleRetry}>
                Try again
              </button>
              <button type="button" className="secondary-button" onClick={this.handleReload}>
                Reload page
              </button>
            </div>
          </section>
        </main>
      </div>
    );
  }
}
