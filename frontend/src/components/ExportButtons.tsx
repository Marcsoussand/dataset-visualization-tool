import { useState } from "react";
import type { ExportFormat, SortOption, SplitFilter } from "../types/api";
import { downloadDatasetExport } from "../api/client";

interface ExportButtonsProps {
  sort: SortOption;
  split: SplitFilter;
  tags: string[];
  total: number;
  disabled?: boolean;
}

export function ExportButtons({ sort, split, tags, total, disabled = false }: ExportButtonsProps) {
  const [exporting, setExporting] = useState<ExportFormat | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleExport(format: ExportFormat) {
    setExporting(format);
    setError(null);
    try {
      await downloadDatasetExport({ format, sort, split, tags });
    } catch (fetchError) {
      setError(fetchError instanceof Error ? fetchError.message : "Export failed");
    } finally {
      setExporting(null);
    }
  }

  return (
    <div className="export-actions">
      <button
        type="button"
        className="secondary-button"
        disabled={disabled || exporting !== null}
        onClick={() => handleExport("csv")}
      >
        {exporting === "csv" ? "Exporting..." : "Export CSV"}
      </button>
      <button
        type="button"
        className="secondary-button"
        disabled={disabled || exporting !== null}
        onClick={() => handleExport("json")}
      >
        {exporting === "json" ? "Exporting..." : "Export JSON"}
      </button>
      <span className="export-hint">{total.toLocaleString()} rows</span>
      {error && <span className="export-error">{error}</span>}
    </div>
  );
}
