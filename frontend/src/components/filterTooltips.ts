import type { SortOption, SplitFilter } from "../types/api";

export const SORT_TOOLTIPS: Partial<Record<SortOption, string>> = {
  default: "Standard browse order by image ID.",
  outlier_desc:
    "Most isolated images first. Isolation score is the mean distance to 10 nearest neighbors in CLIP embedding space — higher means fewer similar images and potential edge cases.",
  outlier_asc:
    "Most typical images first — those with many close neighbors in embedding space (lowest isolation scores).",
};

export const SPLIT_TOOLTIPS: Partial<Record<SplitFilter, string>> = {
  all: "Include images from every split.",
  train: "Training split (~6,000 images). Used for model learning.",
  validation: "Validation split (~1,000 images). Used for tuning and model selection.",
  test: "Test split (~1,000 images). Held out for final evaluation.",
};
