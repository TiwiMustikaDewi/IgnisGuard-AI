# IgnisGuard AI — Technical Optimization & Integration Report

## 1. Optimization Overview

This document summarizes the performance engineering, cross-page integration, and UI/UX refinements applied to IgnisGuard AI while keeping all offline datasets, model artifacts, thresholds, and evaluation results strictly unchanged.

---

## 2. Backend Bottlenecks Identified & Resolved

### Root Causes Found During Baseline Audit
1. **GeoJSON `copy.deepcopy()` + `jsonable_encoder` + per-request GZip**: Four map endpoints (`/api/geospatial/hotspot-map`, `/api/geospatial/prediction-map`, `/api/vulnerability/map`, `/api/mitigation/map`) deep-copied 519 MultiPolygon geometries (~3.4 MB) and re-serialized hundreds of thousands of coordinate pairs via FastAPI's Python `jsonable_encoder` on every request (`1,851–2,468 ms` warm median locally).
2. **Double JSON serialization**: `dataframe_to_records(df)` ran `json.loads(df.to_json(...))`, followed by FastAPI `jsonable_encoder` + `json.dumps`.
3. **Un-cached endpoint aggregations**: `/api/geospatial/hotspots`, `/api/climate/correlation`, `/api/climate/districts`, and `/api/overview/yearly-trend` recomputed Pandas `groupby` / Spearman correlation matrices per call.
4. **Cold-start penalty on first request**: Datasets were loaded lazily on the first HTTP request (`4,391.7 ms` cold `/api/overview/summary`).
5. **Row-wise `apply()` in `mitigation_service.py`**: `classify_demographic` and `classify_priority` invoked Python row loops and repeated threshold lookups.
6. **Empty `backend/requirements.txt`**: Dependency manifest was `0` bytes.

### Implemented Backend Optimizations
- **Startup Cache Warmup & MTime Invalidation (`backend/main.py`, `backend/services/data_service.py`)**: FastAPI `lifespan` preloads master, prediction, population, ENSO, evaluation JSON/CSVs, and pre-sliced GeoJSON templates. `ensure_fresh_caches()` checks file `(st_mtime_ns, st_size)` and clears all registered `@lru_cache`s automatically if runtime datasets change.
- **Static Geometry Slicing + Pre-Compressed Cached Payloads**: `get_boundaries_template()` extracts static `"geometry"` JSON substrings once. Map endpoints serialize only 519 compact `properties` dicts, assemble valid GeoJSON bytes, cache `gzip`-compressed bytes (`compresslevel=5`), attach `ETag` + `Cache-Control`, and return `304 Not Modified` on matching `If-None-Match`.
- **Direct UTF-8 Byte Serialization**: `df_to_json_bytes()` and `encode_json_bytes()` skip intermediate `json.loads` and `jsonable_encoder`.
- **Vectorized Mitigation Scoring (`backend/services/mitigation_service.py`)**: Replaced row-wise `.apply()` with `numpy.select` and dictionary mapping.
- **Backward-Compatible Query Enrichment & Lightweight Endpoints**:
  - Added optional `province` and `district_id` filters across Overview, Geospatial, Climate, Early Warning, Vulnerability, and Mitigation routers.
  - Enriched `/api/geospatial/districts` with `province_name` and `population_matched`.
  - Added `/api/vulnerability/map-attributes` and `/api/mitigation/map-attributes` so the frontend fetches GeoJSON geometry once and only fetches lightweight district attributes on filter changes.
  - Added optional `max_points` downsampling on `/api/model/roc-curve` and `/api/model/pr-curve` (omitting `max_points` returns all `6,175` PR rows unchanged).
  - Configured `CORS_ORIGINS` env var support in `backend/main.py`.

---

## 3. Frontend Architecture & Optimizations

- **Shared Analytical Context (`frontend/src/context/AnalyticalContext.jsx`)**: Synchronizes `year`, `month`, `province`, `districtId`, `activityClass`, and `mitigationPriority` with URL search parameters (`useSearchParams`). Preserves selected scope across top navigation and contextual action buttons (`ContextualJourneyLinks.jsx`), while supporting module-level `?tab=...` sub-navigation.
- **Client Cache, Request Deduplication & Timeout (`frontend/src/services/api.js`, `frontend/src/hooks/useApi.js`)**:
  - Deterministic query-key caching with TTL (5 min dynamic, 30 min static metadata/boundaries).
  - Shared in-flight promise deduplication insulated from individual caller aborts.
  - 25-second timeout via `AbortController`.
  - `keepPreviousData` prevents full-page flashes during filter changes, paired with independent section skeletons (`Skeleton.jsx`) and `ErrorBoundary.jsx`.
- **Boundary Reuse (`frontend/src/hooks/useBoundaries.js`)**: Loads `/api/geospatial/boundaries` once per session and joins monthly attributes in-memory for `HotspotMap`, `PredictionMap`, `VulnerabilityMap`, and `MitigationMap` via a shared canvas-rendered `ChoroplethMap.jsx` (`preferCanvas={true}`).
- **Bundle Code Splitting (`frontend/src/App.jsx`, `frontend/vite.config.js`)**: All 4 consolidated modules (`Overview`, `PetaIklim`, `PrediksiModel`, `MitigasiKerentanan`) plus backward-compatible route aliases are `React.lazy`-loaded with Rolldown vendor splitting (`react-vendor`, `leaflet-vendor`, `recharts-vendor`).
- **UI/UX Design System**: Wide (`max-w-[1920px]`) clean white editorial & public-atlas analytics UI (`#F8FAFC` / `#FFFFFF` canvas, crisp `#0F172A` **Poppins** typography) using multi-signal semantic color encoding (Red `#DC2626` severe/worst year, Ember `#EA580C` hotspots, Amber `#D97706` moderate warning, Sky `#0284C7` rainfall/soil wetness, Indigo `#4F46E5` demographics/recall metrics, Green `#16A34A` safe/low). Features a fiery flame emblem logo (`public/ignisguard-logo.png`), unclipped `z-[80]` filter popovers (`PageHeader.jsx`, `FilterDropdown.jsx`), animated pulsing fire markers on active/high-risk districts (`HotspotMap.jsx`, `PredictionMap.jsx`), and a non-template editorial Ringkasan atlas (`Overview.jsx` integrating headline bare numerals, 2018–2025 chronology scrubber, embedded 519-district `HotspotMap`, 12-month thermal pulse calendar strip, continuous 7-island spectrum mosaic, top-10 ranked district dispatch, and 4 natural weather trigger meters without generic KPI/chart card grids). All backend mitigation texts (`mitigation_service.py`) and frontend strings are localized in plain Bahasa Indonesia.

---

## 4. Measured Benchmarks (Before vs After)

**Test Environment**: Intel Core i3-5005U (2 cores / 4 threads @ 2.00 GHz), Windows 10 Pro, 5.9 GB RAM, Python 3.10.6, `uvicorn` localhost (`127.0.0.1`), `Accept-Encoding: gzip`.  
**Sample Counts**: Baseline = 1 cold + 5 warm runs per endpoint; Post-Optimization = 1 cold + 20 warm runs per endpoint (reporting median and p95).

| Endpoint | Baseline Cold | Baseline Warm Med | Optimized Cold | Optimized Warm Med | Optimized Warm p95 | Wire Size |
|---|---:|---:|---:|---:|---:|---:|
| `/api/overview/summary?year=2025` | 4,391.7 ms | 25.1 ms | 64.4 ms | 16.2 ms | 29.4 ms | 0.4 KB |
| `/api/geospatial/boundaries` | 1,768.7 ms | 1,462.4 ms | 27.4 ms | 18.3 ms | 44.9 ms | 983.0 KB |
| `/api/geospatial/hotspots?year=2025&month=9` | 484.8 ms | 203.1 ms | 32.8 ms | 14.6 ms | 26.7 ms | 21.7 KB |
| `/api/geospatial/hotspot-map?year=2025&month=9` | 2,045.6 ms | 2,224.3 ms | 285.1 ms | 18.6 ms | 32.9 ms | 1,011.2 KB |
| `/api/geospatial/prediction-map?month=9` | 2,460.1 ms | 2,468.4 ms | 297.0 ms | 10.0 ms | 27.3 ms | 1,031.2 KB |
| `/api/climate/correlation` (2018–2025) | 117.6 ms | 138.0 ms | 138.0 ms | 15.3 ms | 28.8 ms | 0.8 KB |
| `/api/model/pr-curve` (full 6,175 pts) | 184.5 ms | 215.4 ms | 76.1 ms | 7.0 ms | 13.9 ms | 76.3 KB |
| `/api/model/pr-curve?max_points=400` | — | — | 12.0 ms | 7.7 ms | 15.4 ms | 6.2 KB |
| `/api/vulnerability/map` | 2,609.1 ms | 1,851.2 ms | 269.1 ms | 17.6 ms | 38.9 ms | 1,014.2 KB |
| `/api/vulnerability/map-attributes` | — | — | 27.5 ms | 10.7 ms | 16.3 ms | 22.8 KB |
| `/api/vulnerability/exposure?month=9` | 3,349.6 ms | 48.0 ms | 45.2 ms | 15.6 ms | 19.4 ms | 0.9 KB |
| `/api/mitigation/summary?month=9` | 2,521.6 ms | 17.4 ms | 18.6 ms | 11.4 ms | 19.5 ms | 0.7 KB |
| `/api/mitigation/map?month=9` | 2,185.1 ms | 1,992.4 ms | 317.7 ms | 10.1 ms | 22.9 ms | 1,058.0 KB |
| `/api/mitigation/map-attributes?month=9` | — | — | 41.8 ms | 13.4 ms | 26.1 ms | 39.6 KB |

### Frontend Production Build (`vite build`)
- **Baseline**: `1,009.32 kB` single JS chunk (`287.56 kB` gzip), `21.31 s`, 1 `oxlint` warning.
- **Optimized (4-Module Clean White Editorial Atlas + Public Karhutla UI)**: Entry chunk `25.98 kB` (`8.73 kB` gzip), lazy module chunks `28.32–46.08 kB` (`8.36–12.17 kB` gzip), vendor chunks (`react-vendor` `257.74 kB`, `leaflet-vendor` `153.41 kB`, `recharts-vendor` `480.59 kB`), built in `2.19 s`, `0` chunk warnings, `0` `oxlint` errors/warnings across `48` files (`231 ms`), and `37/37` live FastAPI ASGI + dataset + island breakdown checks passing (`100% PASS`).
