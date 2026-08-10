import { Outlet } from "react-router-dom";
import { useEffect, useState } from "react";
import { getStats } from "../api/client";
import type { DatasetStats } from "../types/api";

export function Layout() {
  const [stats, setStats] = useState<DatasetStats | null>(null);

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
          {stats && (
            <p className="stats-line">
              {stats.images.toLocaleString()} images ·{" "}
              {stats.captions.toLocaleString()} captions ·{" "}
              {stats.indexed_images.toLocaleString()} indexed
            </p>
          )}
        </div>
      </header>
      <main className="app-main">
        <Outlet />
      </main>
    </div>
  );
}
