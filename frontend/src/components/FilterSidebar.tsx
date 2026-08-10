import type { FiltersResponse, SortOption, SplitFilter } from "../types/api";
import { SORT_TOOLTIPS, SPLIT_TOOLTIPS } from "./filterTooltips";
import { Tooltip } from "./Tooltip";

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

function FilterRadio({
  name,
  checked,
  label,
  tooltip,
  onChange,
}: {
  name: string;
  checked: boolean;
  label: string;
  tooltip?: string;
  onChange: () => void;
}) {
  return (
    <label className="filter-option">
      <input type="radio" name={name} checked={checked} onChange={onChange} className="visually-hidden" />
      <span className="custom-radio" aria-hidden="true" />
      <span className="filter-option-label">
        {label}
        {tooltip && <Tooltip text={tooltip} />}
      </span>
    </label>
  );
}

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
            <FilterRadio
              key={option}
              name="sort"
              checked={sort === option}
              label={SORT_LABELS[option as SortOption] ?? option}
              tooltip={SORT_TOOLTIPS[option as SortOption]}
              onChange={() => onSortChange(option as SortOption)}
            />
          ),
        )}
      </section>

      <section className="filter-group">
        <h3>Split</h3>
        <FilterRadio
          name="split"
          checked={split === "all"}
          label="All"
          tooltip={SPLIT_TOOLTIPS.all}
          onChange={() => onSplitChange("all")}
        />
        {(filters?.splits ?? []).map((option) => (
          <FilterRadio
            key={option}
            name="split"
            checked={split === option}
            label={option}
            tooltip={SPLIT_TOOLTIPS[option as SplitFilter]}
            onChange={() => onSplitChange(option as SplitFilter)}
          />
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
