# IgnisGuard AI

**Spatiotemporal Wildfire Early Warning & Mitigation Intelligence**  
*Beyond Prediction, Towards Prevention.*

IgnisGuard AI is an integrated geospatial analytics and machine learning decision-support dashboard for analyzing wildfire (karhutla) hotspot patterns in Indonesia. It connects satellite thermal detections, monthly climate indicators, historical 2025 XGBoost activity evaluations, BPS 2025 age-based demographic vulnerability, and heuristic mitigation prioritization into a unified 4-module analytical journey.

---

## Analytical Workflow

The dashboard is structured as an integrated cross-module pipeline sharing filter state (`year`, `month`, `province`, `districtId`, `activityClass`, `mitigationPriority`) via `AnalyticalContext` and URL search parameters. It is presented **100% in Bahasa Indonesia** with plain, public-friendly Indonesian explanations on a clean white responsive layout (`#F8FAFC` / `#FFFFFF`) with purposeful multi-signal semantic colors (Crimson Red `#DC2626` for severe peaks/critical risk, Ember Orange `#EA580C` for hotspot surges, Amber `#D97706` for moderate warning, Sky Blue `#0284C7` for rainfall/humidity/soil moisture, Indigo `#4F46E5` for AI metrics & demographics, Green `#16A34A` for low/safe conditions), **Poppins** font, **GSAP + ScrollTrigger** animated `CountUpText` counters, a flame emblem logo (`public/ignisguard-logo.png`), a balanced clean-white `TopNavbar` with integrated 519-district search & mobile bottom navigation dock, multi-layer interactive choropleth maps with animated pulsing fire markers on active hotspots and High-risk districts, and island-level Actual High vs Predicted High comparisons across Indonesia's 7 island groups:

1. **Ringkasan (`/`)** — Asymmetric editorial Indonesian Wildfire Atlas & Citizen Dispatch (`Overview.jsx`): headline live numerals over thin hairlines, interactive 2018–2025 chronology scrubber, embedded 519-district pulsing fire map (`HotspotMap`), 12-month thermal pulse strip, full-width 7-island spectrum mosaic, top-10 ranked district dispatch, and 4 environmental trigger meters without repetitive KPI/chart card grids.
2. **Peta & Iklim (`/peta-iklim`, sub-tabs `?tab=sebaran` & `?tab=iklim`)** — Combines **Sebaran Hotspot** (519 GeoBoundaries ADM2 features, district ranking, drilldown) and **Iklim & ENSO** (NASA POWER monthly temperature, rainfall, relative humidity, 10m wind speed, surface/root-zone soil wetness, NOAA ONI context, and descriptive Spearman rank correlations). Legacy routes `/geospatial` and `/climate` remain supported as aliases.
3. **Prediksi & Model (`/prediksi-model`, sub-tabs `?tab=peringatan` & `?tab=evaluasi`)** — Combines **Peringatan Dini 2025** (historical 2025 XGBoost hotspot activity predictions: `Rendah: 0–1`, `Sedang: 2–16`, `Tinggi: ≥ 17`, threshold `0.30`) and **Evaluasi Model AI** (benchmark against Persistence, Logistic Regression, and Random Forest, confusion matrix, ROC/PR curves, top-15 feature importance, and recall-precision trade-offs). Legacy routes `/early-warning` and `/model-performance` remain supported as aliases.
4. **Kerentanan & Mitigasi (`/mitigasi-risiko`, sub-tabs `?tab=mitigasi` & `?tab=kerentanan`)** — Combines **Prioritas Mitigasi** (3×3 decision matrix of Predicted Activity × Demographic Vulnerability tertiles, regional action checklists, priority ranking up to 50 rows, sanitized CSV export) and **Kerentanan Penduduk** (BPS 2025 structure: `284,438,782` total; `88,307,465` children 0–14 & elderly 65+, province/district exposure proxies paired with 2025 predictions). Legacy routes `/mitigation` and `/vulnerability` remain supported as aliases.

---

## Verified Dataset & Research Integrity

- **Spatial Coverage**: 519 GeoBoundaries ADM2 polygons (`514` matched BPS districts + `5` non-BPS geographic features kept as `Unavailable`, never coerced to zero).
- **Period**: 2018–2025 (`49,824` master district-month rows; `48,267` with hotspot archive available from April 2018–December 2025; Jan–Mar 2018 kept as `null`).
- **Hotspots**: `1,307,603` raw → `1,115,948` cleaned → `1,114,114` spatially mapped (`99.84%`).
- **ML Split**: `31,140` training (2019–2023), `6,228` validation (2024), `6,228` held-out test (2025), `79` lagged/spatial/seasonal features.
- **XGBoost 2025 Test Metrics**: Accuracy `68.08%`, Macro F1 `62.84%`, High Precision `45.19%`, High Recall `80.31%`, High F2 `69.51%`, High ROC-AUC `92.14%`, High Average Precision `67.81%`.

### Scientific Limitations (Preserved Across UI & API)

- Satellite hotspots are thermal detections, not confirmed wildfire incidents.
- Early Warning outputs represent **historical evaluation for 2025**, not real-time forecasts.
- High-class scores are model outputs, not calibrated probabilities of fire occurrence.
- Population counts are administrative demographic exposure proxies, not casualties or smoke-exposed individuals.
- NASA POWER values come from district representative sample points, not polygon-wide averages.
- Spearman correlations are descriptive associations and do not establish causation.
- Mitigation priorities are developer-defined heuristics, not official emergency orders.

---

## Architecture & Key Optimizations

- **Backend (`backend/`)**: FastAPI + Uvicorn serving pre-processed Parquet/GeoJSON/JSON files with startup cache warmup (`lifespan`), automatic dataset mtime/size cache invalidation, vectorized mitigation scoring, static GeoJSON geometry slicing (eliminating `deepcopy` and redundant `jsonable_encoder` passes), pre-compressed GZip responses, `ETag` / `304 Not Modified` support, and lightweight map-attribute endpoints.
- **Frontend (`frontend/`)**: React 19 + Vite 8 + Tailwind CSS v4 + React Router + Recharts + React Leaflet (`preferCanvas={true}`). Features `React.lazy` route splitting, Rolldown vendor chunking, shared `AnalyticalProvider` synced with URL query parameters, client-side TTL caching + request deduplication + `AbortController` + 25s timeout, independent per-section skeleton loading, and single-fetch GeoJSON boundary reuse across all 4 choropleth maps.

---

## Project Structure

```text
IgnisGuard-AI/
├── backend/
│   ├── main.py
│   ├── requirements.txt
│   ├── routers/            # 7 FastAPI routers
│   └── services/           # data_service.py, mitigation_service.py
├── frontend/
│   ├── .env.example
│   ├── vite.config.js
│   └── src/
│       ├── components/     # layout, ui, charts, maps (shared ChoroplethMap)
│       ├── context/        # AnalyticalContext URL-synced state
│       ├── hooks/          # useApi, useBoundaries, useAnalyticalContext
│       ├── pages/          # 4 consolidated lazy-loaded modules + sub-panels
│       ├── services/       # api.js (TTL cache + in-flight deduplication)
│       └── utils/          # formatters & semantic color palettes
├── data/
│   ├── raw/                # Local only (gitignored)
│   └── processed/          # Preprocessed runtime datasets & optimized GeoJSON
├── machine-learning/
│   ├── models/             # Trained model configs & thresholds
│   └── evaluation/         # Held-out 2025 evaluation artifacts
├── scripts/                # Offline data & ML pipeline scripts (01–15)
└── docs/                   # Technical optimization & benchmark documentation
```

---

## Running Locally (Windows PowerShell)

### Prerequisites
- Python 3.10+
- Node.js 20+ & npm

### Terminal 1 — FastAPI Backend
```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r backend/requirements.txt
python -m uvicorn backend.main:app --reload --port 8000
```
- Health check: `http://localhost:8000/api/health`
- API docs: `http://localhost:8000/docs`

### Terminal 2 — React Frontend
```powershell
cd frontend
npm install
Copy-Item .env.example .env
npm run dev
```
- Dashboard URL: `http://localhost:5173`

### Production Build & Lint
```powershell
cd frontend
npm run lint
npm run build
```

---

## Production Deployment Notes

- **Backend (Render)**:
  - Start command: `uvicorn backend.main:app --host 0.0.0.0 --port $PORT`
  - Set environment variable `CORS_ORIGINS=https://your-vercel-domain.vercel.app`
- **Frontend (Vercel)**:
  - Root directory: `frontend`
  - Build command: `npm run build`, Output directory: `dist`
  - Set environment variable `VITE_API_URL=https://your-render-backend.onrender.com`

---

## Additional Documentation

See [docs/TECHNICAL_OPTIMIZATION_REPORT.md](docs/TECHNICAL_OPTIMIZATION_REPORT.md) for API contracts, before/after benchmarks, and cross-page integration details.
