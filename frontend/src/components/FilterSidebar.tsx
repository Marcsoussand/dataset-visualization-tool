import type { FiltersResponse, SortOption, SplitFilter } from "../types/api";

interface FilterSidebarProps {
  filters: FiltersResponse | null;
  sort: SortOption;
  split: SplitFilter;
  tags: string[];
  onSortChange: (sort: SortOption) => void;
  onSplitChange: (split: SplitFilter) => void;
  onAddTag: (tag: string) => void;
}

const SORT_LABELS: Record<SortOption, string> = {
  default: "Default",
  outlier_desc: "Long-tail first",
  outlier_asc: "Short-tail first",
};

export function FilterSidebar({
  filters,
  sort,
  split,
  tags,
  onSortChange,
  onSplitChange,
  onAddTag,
}: FilterSidebarProps) {
  return (
    <aside className="filter-sidebar">
      <h2>Filters</h2>

      <section className="filter-group">
        <h3>Sort</h3>
        {(filters?.sort_options ?? ["default", "outlier_desc", "outlier_asc"]).map(
          (option) => (
            <label key={option} className="filter-option">
              <input
                type="radio"
                name="sort"
                checked={sort === option}
                onChange={() => onSortChange(option as SortOption)}
              />
              {SORT_LABELS[option as SortOption] ?? option}
            </label>
          ),
        )}
      </section>

      <section className="filter-group">
        <h3>Split</h3>
        <label className="filter-option">
          <input
            type="radio"
            name="split"
            checked={split === "all"}
            onChange={() => onSplitChange("all")}
          />
          All
        </label>
        {(filters?.splits ?? []).map((option) => (
          <label key={option} className="filter-option">
            <input
              type="radio"
              name="split"
              checked={split === option}
              onChange={() => onSplitChange(option as SplitFilter)}
            />
            {option}
          </label>
        ))}
      </section>

      <section className="filter-group">
        <h3>Suggested keywords</h3>
        <div className="keyword-list">
          {(filters?.suggested_keywords ?? []).map((keyword) => (
            <button
              key={keyword}
              type="button"
              className={`keyword-chip ${tags.includes(keyword) ? "active" : ""}`}
              onClick={() => onAddTag(keyword)}
              disabled={tags.includes(keyword)}
            >
              {keyword}
            </button>
          ))}
        </div>
      </section>
    </aside>
  );
}
