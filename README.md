# Dataset Visualization Tool

A local web app for exploring the [Flickr8k](https://huggingface.co/datasets/jxie/flickr8k) dataset. Browse images, inspect captions, run semantic text-to-image search with CLIP, and discover long-tail examples isolated in embedding space.

Built as a compact demo of an **AI search and edge-case discovery workflow**: natural-language retrieval, transparent similarity scores, and outlier detection over a vision-language embedding space.

Everything runs locally - no cloud services, no paid APIs.

---

## Features

### Shipped

- **Unified Explore page** - browse, semantic search, filters, and map view in one place
- **Multi-tag search** - combine concepts like `dog` + `beach` (CLIP intersection)
- **Filters & sorting** - dataset split, long-tail / short-tail ordering, suggested keywords
- **Advanced pagination** - first, previous, editable page number, next, last
- **Embedding map (Tier 2)** - interactive UMAP scatter plot with filter-aware highlight (tags + split)
- **Progressive map zoom (Tier 3)** - full point cloud at overview; thumbnails from 2x up to **200x** deep zoom
- **Map UX** - pan/zoom state persisted in URL; hovered thumbnail brought to front; **Filtered only** toggle aligned with Explore filters
- **Detail view** - full image, all 5 captions, metadata, lightbox, keyboard navigation (left / right)
- **Similar images** - k-NN neighbors in CLIP space from the detail page
- **Export** - download filtered results as CSV or JSON (all matching rows, not just the current page)
- **Filter tooltips** - explanations for long-tail / short-tail sort and train / val / test splits
- **Dark mode** - persisted theme toggle in the header
- **Resilience** - global React error boundary (recover without full reload) + backend health banner when the API is down
- **Precomputed index** - embeddings and UMAP coords shipped in `artifacts/` (~16 MB)

All three implementation tiers from the original plan are shipped (browse + search + long-tail, UMAP map, progressive thumbnail zoom).

### Screenshots

| Explore grid | Semantic search |
|---|---|
| ![Explore grid](docs/screenshots/explore-grid.png) | ![Explore search](docs/screenshots/explore-search.png) |

| Embedding map | Detail + similar images |
|---|---|
| ![Explore map](docs/screenshots/explore-map.png) | ![Detail similar](docs/screenshots/detail-similar.png) |

---

## Prerequisites

- **Python 3.11+**
- **Node.js 18+**
- ~2 GB free disk space (PyTorch + dataset images)
- Internet connection for first-time setup (dataset download + CLIP model weights)

---

## Quick start

### 1. Clone and install dependencies

```bash
git clone https://github.com/Marcsoussand/dataset-visualization-tool.git
cd dataset-visualization-tool

# Backend
cd backend
python -m venv .venv
# Windows
.venv\Scripts\activate
# macOS / Linux
source .venv/bin/activate

pip install -r requirements.txt

# Frontend
cd ../frontend
npm install
```

### 2. Download dataset

From `backend/` with your virtual environment active:

```bash
python scripts/download_data.py
```

This downloads Flickr8k from HuggingFace into `data/images/` and populates `data/dataset.db` (~8000 images, ~40 000 captions). Expect **2-5 minutes** depending on your connection.

Quick smoke test with a subset:

```bash
python scripts/download_data.py --limit 100 --force
```

### 3. Build index (optional if artifacts are present)

Precomputed embeddings are included in `artifacts/` so you can skip this step on first run.

To rebuild locally:

```bash
python scripts/build_index.py --force
```

This encodes all images with CLIP, computes outlier scores, and runs UMAP. On CPU, expect **5-15 minutes** for the full dataset. Use `--limit 100` for a faster test.

### 4. Run the application

**Terminal 1 - backend** (from `backend/`):

```bash
uvicorn app.main:app --reload --port 8000
```

**Terminal 2 - frontend** (from `frontend/`):

```bash
npm run dev
```

Open http://localhost:5173

API docs: http://localhost:8000/docs

**Dev note:** `frontend/.env.development` points the app at `http://127.0.0.1:8000/api` directly (avoids Vite proxy issues on some setups). Override with `VITE_API_BASE_URL` if needed.

---

## Project structure

```
dataset-visualization-tool/
├── backend/
│   ├── app/
│   │   ├── api/           # REST route handlers
│   │   ├── db/            # SQLite schema and queries
│   │   ├── models/        # Pydantic response schemas
│   │   └── services/      # CLIP encoder, embedding index, UMAP
│   └── scripts/
│       ├── download_data.py
│       └── build_index.py
├── frontend/
│   └── src/
│       ├── pages/         # Explore (unified), Detail
│       ├── components/    # Search, filters, map, export, etc.
│       └── api/           # Fetch client
├── artifacts/             # Precomputed embeddings + UMAP (committed)
├── data/                  # Downloaded images + SQLite (gitignored)
└── README.md
```

---

## API overview

| Endpoint | Description |
|----------|-------------|
| `GET /api/health` | Health check (used by the frontend backend-status banner) |
| `GET /api/images/stats` | Dataset counts |
| `GET /api/images?page&limit&sort&split` | Paginated browse with filters |
| `GET /api/images/{id}` | Image detail + captions + UMAP coords |
| `GET /api/images/{id}/similar?limit` | k-NN similar images (CLIP cosine similarity) |
| `GET /api/images/{id}/file` | JPEG file |
| `GET /api/search/semantic?tags&page&limit&sort&split` | Multi-tag CLIP search (paginated) |
| `GET /api/search/semantic/matches?tags&split` | All matching image IDs for map highlight / Filtered only |
| `GET /api/export/dataset?format=csv\|json&sort&split&tags` | Export filtered dataset rows |
| `GET /api/projection` | 2D UMAP coordinates |
| `GET /api/filters` | Splits, sort options, suggested keywords |

**Map filter note:** sort affects grid ordering only. Map highlight and **Filtered only** follow **tags + split**, matching the Explore result set.

---

## Architecture notes

### Stack

- **Frontend:** React, TypeScript, Vite, React Router
- **Backend:** FastAPI, SQLite
- **ML:** CLIP (`openai/clip-vit-base-patch32`) via Hugging Face Transformers, UMAP

### Design decisions

**Why CLIP?** Cross-modal text-to-image retrieval matches how vision-language researchers search datasets. Text queries are encoded at runtime; image embeddings are precomputed.

**Why ship precomputed embeddings?** Avoids making evaluation depend on ML compute time on an unknown machine. First launch is dominated by pip install and image download, not encoding 8000 images.

**Outlier score:** Mean cosine distance to k=10 nearest neighbors in CLIP embedding space. Higher score means more isolated - a potential long-tail case.

**Why SQLite?** Zero infrastructure, single file, sufficient for 8000 rows. FTS or vector DB would be the next step at scale.

### Scaling path

- 100k+ images: FAISS or hnswlib for approximate nearest-neighbor search
- Multi-user / concurrent writes: Postgres
- Embedding precompute: batch job on GPU cluster, store in object storage

### Extending to another dataset

1. Implement a new ingest script (or generalize `download_data.py`) to populate `images` and `captions` tables.
2. Run `build_index.py` to generate embeddings and outlier scores.
3. No frontend changes required if the schema is preserved.

---

## Development commands

```bash
# Re-download dataset from scratch
python scripts/download_data.py --force

# Rebuild embedding index
python scripts/build_index.py --force

# Production frontend build
cd frontend && npm run build
```

---

## First-run time estimate

| Step | Time |
|------|------|
| pip install (includes PyTorch) | 1-3 min |
| npm install | 1-2 min |
| Dataset download | 2-5 min |
| Embedding precompute | **skipped** (artifacts included) |
| CLIP preload on backend startup | ~5-15 sec (first request after boot) |
| **Total cold start** | **~5-10 min** |

---

## License

Add a license file if you plan to open-source this repository.
