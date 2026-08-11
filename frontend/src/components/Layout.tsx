import { Outlet } from "react-router-dom";
import { useEffect, useState } from "react";
import { getStats } from "../api/client";
import { BackendStatusBanner } from "./BackendStatusBanner";
import { useBackendHealth } from "../hooks/useBackendHealth";
import { useTheme } from "../hooks/useTheme";
import type { DatasetStats } from "../types/api";

export function Layout() {
  const { theme, toggleTheme } = useTheme();
  const [stats, setStats] = useState<DatasetStats | null>(null);
  const { isBackendDown } = useBackendHealth();

  useEffect(() => {
    getStats()
      .then(setStats)
      .catch(() => setStats(null));
  }, []);

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="header-inner">
          <div>
            <p className="eyebrow">Flickr8k Explorer</p>
            <h1>Dataset Visualization Tool</h1>
          </div>
          <div className="header-actions">
            {stats && (
              <p className="stats-line stats-pill">
                {stats.images.toLocaleString()} images ·{" "}
                {stats.captions.toLocaleString()} captions ·{" "}
                {stats.indexed_images.toLocaleString()} indexed
              </p>
            )}
            <button
              type="button"
              className="theme-toggle"
              onClick={toggleTheme}
              aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
            >
              {theme === "dark" ? (
                <>
                  <SunIcon />
                  Light mode
                </>
              ) : (
                <>
                  <MoonIcon />
                  Dark mode
                </>
              )}
            </button>
          </div>
        </div>
      </header>
      <BackendStatusBanner visible={isBackendDown} />
      <main className="app-main">
        <Outlet />
      </main>
    </div>
  );
}

function SunIcon() {
  return (
    <svg
      className="theme-toggle-icon"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
    </svg>
  );
}

function MoonIcon() {
  return (
    <svg
      className="theme-toggle-icon"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
    </svg>
  );
}
