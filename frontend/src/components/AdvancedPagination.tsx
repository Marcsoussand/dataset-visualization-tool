import { useEffect, useState } from "react";

interface AdvancedPaginationProps {
  page: number;
  totalPages: number;
  onPageChange: (page: number) => void;
}

export function AdvancedPagination({
  page,
  totalPages,
  onPageChange,
}: AdvancedPaginationProps) {
  const [inputValue, setInputValue] = useState(String(page));

  useEffect(() => {
    setInputValue(String(page));
  }, [page]);

  if (totalPages <= 1) {
    return null;
  }

  function commitPage() {
    const parsed = Number(inputValue);
    if (!Number.isFinite(parsed)) {
      setInputValue(String(page));
      return;
    }
    const clamped = Math.min(Math.max(1, Math.trunc(parsed)), totalPages);
    setInputValue(String(clamped));
    if (clamped !== page) {
      onPageChange(clamped);
    }
  }

  return (
    <div className="pagination advanced-pagination">
      <button
        type="button"
        className="pagination-icon-btn"
        title="First page"
        aria-label="First page"
        disabled={page <= 1}
        onClick={() => onPageChange(1)}
      >
        «
      </button>
      <button
        type="button"
        className="pagination-icon-btn"
        title="Previous page"
        aria-label="Previous page"
        disabled={page <= 1}
        onClick={() => onPageChange(page - 1)}
      >
        ‹
      </button>

      <label className="page-input-label">
        Page
        <input
          type="number"
          min={1}
          max={totalPages}
          value={inputValue}
          onChange={(event) => setInputValue(event.target.value)}
          onBlur={commitPage}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              commitPage();
            }
          }}
        />
        of {totalPages}
      </label>

      <button
        type="button"
        className="pagination-icon-btn"
        title="Next page"
        aria-label="Next page"
        disabled={page >= totalPages}
        onClick={() => onPageChange(page + 1)}
      >
        ›
      </button>
      <button
        type="button"
        className="pagination-icon-btn"
        title="Last page"
        aria-label="Last page"
        disabled={page >= totalPages}
        onClick={() => onPageChange(totalPages)}
      >
        »
      </button>
    </div>
  );
}
