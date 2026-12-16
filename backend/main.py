from contextlib import asynccontextmanager
import os

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware

from backend.routers import (
    climate,
    early_warning,
    geospatial,
    mitigation,
    model_performance,
    overview,
    vulnerability,
)
from backend.services.data_service import warmup_data_cache
from backend.services.mitigation_service import build_mitigation_data, get_demographic_thresholds


def _get_cors_origins() -> list[str]:
    raw = os.getenv(
        "CORS_ORIGINS",
        "http://localhost:5173,http://127.0.0.1:5173",
    )
    return [origin.strip() for origin in raw.split(",") if origin.strip()]


@asynccontextmanager
async def lifespan(_app: FastAPI):
    warmup_data_cache()
    get_demographic_thresholds()
    # Warm September 2025 (default operational month) mitigation table
    build_mitigation_data(9)
    yield


app = FastAPI(
    title="IgnisGuard AI API",
    description=(
        "Spatiotemporal Wildfire Early Warning "
        "and Mitigation Intelligence"
    ),
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    GZipMiddleware,
    minimum_size=1000,
    compresslevel=5,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=_get_cors_origins(),
    allow_origin_regex=r"^https?://(localhost|127\.0\.0\.1)(:\d+)?$|^https://[a-zA-Z0-9-]+\.(vercel\.app|netlify\.app|hf\.space)$",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ==========================================
# REGISTER ALL API ROUTERS
# ==========================================

app.include_router(overview.router)
app.include_router(geospatial.router)
app.include_router(climate.router)
app.include_router(early_warning.router)
app.include_router(model_performance.router)
app.include_router(vulnerability.router)
app.include_router(mitigation.router)


# ==========================================
# ROOT ENDPOINT
# ==========================================

@app.get("/")
def root():
    return {
        "project": "IgnisGuard AI",
        "status": "online",
        "version": "1.0.0",
        "model": "XGBoost",
        "documentation": "/docs",
    }


# ==========================================
# HEALTH CHECK
# ==========================================

@app.get("/api/health")
def health_check():
    return {
        "status": "healthy",
        "service": "IgnisGuard AI Backend",
    }
