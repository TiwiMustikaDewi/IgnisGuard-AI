
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware

from backend.routers import (
    overview,
    model_performance,
    early_warning,
    geospatial,
    climate,
    vulnerability,
    mitigation
)


app = FastAPI(

    title="IgnisGuard AI API",

    description=(
        "Spatiotemporal Wildfire Early Warning "
        "and Mitigation Intelligence"
    ),

    version="1.0.0"
)

app.add_middleware(
    GZipMiddleware,
    minimum_size=1000,
    compresslevel=5
)


app.add_middleware(

    CORSMiddleware,

    allow_origins=[

        "http://localhost:5173",

        "http://127.0.0.1:5173"
    ],

    allow_credentials=True,

    allow_methods=["*"],

    allow_headers=["*"]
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

        "documentation": "/docs"
    }


# ==========================================
# HEALTH CHECK
# ==========================================

@app.get("/api/health")
def health_check():

    return {

        "status": "healthy",

        "service": "IgnisGuard AI Backend"
    }
