from __future__ import annotations

from functools import lru_cache
from typing import Optional

from fastapi import APIRouter, Query, Request
import pandas as pd

from backend.services.data_service import (
    CachedPayload,
    build_http_response,
    df_to_json_bytes,
    encode_json_bytes,
    ensure_fresh_caches,
    filter_master_data,
    get_enso_data,
    make_cached_payload,
    normalize_district_param,
    normalize_province_param,
    register_cache,
)


router = APIRouter(
    prefix="/api/climate",
    tags=["Climate Intelligence"],
)


CLIMATE_COLUMNS = [
    "T2M",
    "T2M_MAX",
    "T2M_MIN",
    "RH2M",
    "rainfall_monthly_mm",
    "WS10M",
    "GWETTOP",
    "GWETROOT",
]


def _safe_mean(series: pd.Series, digits: int) -> Optional[float]:
    val = series.mean()
    if pd.isna(val):
        return None
    return round(float(val), digits)


@register_cache
@lru_cache(maxsize=64)
def _climate_summary_payload(
    year: int,
    month: Optional[int],
    province_norm: Optional[str],
    district_id_norm: Optional[str],
) -> CachedPayload:
    df = filter_master_data(
        year=year,
        month=month,
        district_id=district_id_norm,
        province=province_norm,
    )

    result = {
        "year": year,
        "month": month,
        "observations": len(df),
        "district_features": int(df["district_id"].nunique()),
        "mean_temperature": _safe_mean(df["T2M"], 2),
        "mean_max_temperature": _safe_mean(df["T2M_MAX"], 2),
        "mean_min_temperature": _safe_mean(df["T2M_MIN"], 2),
        "mean_humidity": _safe_mean(df["RH2M"], 2),
        "mean_monthly_rainfall": _safe_mean(df["rainfall_monthly_mm"], 2),
        "mean_wind_speed": _safe_mean(df["WS10M"], 2),
        "mean_surface_soil_wetness": _safe_mean(df["GWETTOP"], 4),
        "mean_root_zone_wetness": _safe_mean(df["GWETROOT"], 4),
        "aggregation": (
            "District representative sample point"
            if district_id_norm
            else "Unweighted mean of district sample points"
        ),
        "source": "NASA POWER",
    }
    return make_cached_payload(encode_json_bytes(result))


@register_cache
@lru_cache(maxsize=64)
def _monthly_climate_trend_payload(
    year: int,
    province_norm: Optional[str],
    district_id_norm: Optional[str],
) -> CachedPayload:
    df = filter_master_data(
        year=year,
        district_id=district_id_norm,
        province=province_norm,
    )
    if df.empty:
        return make_cached_payload(b"[]")

    result = (
        df.groupby("month", as_index=False)
        .agg(
            temperature=("T2M", "mean"),
            max_temperature=("T2M_MAX", "mean"),
            min_temperature=("T2M_MIN", "mean"),
            humidity=("RH2M", "mean"),
            rainfall=("rainfall_monthly_mm", "mean"),
            wind_speed=("WS10M", "mean"),
            surface_soil_wetness=("GWETTOP", "mean"),
            root_zone_wetness=("GWETROOT", "mean"),
        )
    )
    hotspot_sums = (
        df.groupby("month")["hotspot_count"]
        .sum(min_count=1)
        .reset_index(name="hotspot_count")
    )
    result = result.merge(hotspot_sums, on="month", how="left")
    return make_cached_payload(df_to_json_bytes(result))


@register_cache
@lru_cache(maxsize=64)
def _district_climate_payload(
    year: int,
    month: int,
    province_norm: Optional[str],
    district_id_norm: Optional[str],
) -> CachedPayload:
    df = filter_master_data(
        year=year,
        month=month,
        district_id=district_id_norm,
        province=province_norm,
    )
    if df.empty:
        return make_cached_payload(b"[]")

    columns = [
        "district_id",
        "district_name",
        "province_name",
        "latitude",
        "longitude",
        "year",
        "month",
        "hotspot_count",
    ] + CLIMATE_COLUMNS

    return make_cached_payload(df_to_json_bytes(df[columns]))


@register_cache
@lru_cache(maxsize=64)
def _correlation_payload(
    year: Optional[int],
    province_norm: Optional[str],
    district_id_norm: Optional[str],
) -> CachedPayload:
    df = filter_master_data(
        year=year,
        district_id=district_id_norm,
        province=province_norm,
    )
    df = df[df["hotspot_archive_available"]]

    columns = CLIMATE_COLUMNS + ["hotspot_count"]
    matrix = []

    if not df.empty:
        correlation = df[columns].corr(method="spearman")
        for row in columns:
            for column in columns:
                value = correlation.loc[row, column]
                matrix.append(
                    {
                        "variable_x": row,
                        "variable_y": column,
                        "correlation": (
                            None if pd.isna(value) else round(float(value), 4)
                        ),
                    }
                )
    else:
        for row in columns:
            for column in columns:
                matrix.append(
                    {
                        "variable_x": row,
                        "variable_y": column,
                        "correlation": None,
                    }
                )

    payload = {
        "method": "Spearman",
        "year": year,
        "observations": len(df),
        "variables": columns,
        "matrix": matrix,
        "interpretation": "Descriptive association, not causation",
    }
    return make_cached_payload(encode_json_bytes(payload))


@register_cache
@lru_cache(maxsize=16)
def _enso_payload(year: Optional[int]) -> CachedPayload:
    df = get_enso_data()
    if year is not None:
        df = df[df["year"] == year]
    if df.empty:
        return make_cached_payload(b"[]")
    return make_cached_payload(df_to_json_bytes(df))


# ==========================================
# 1. CLIMATE SUMMARY
# ==========================================

@router.get("/summary")
def climate_summary(
    request: Request,
    year: int = Query(default=2025, ge=2018, le=2025),
    month: Optional[int] = Query(default=None, ge=1, le=12),
    province: Optional[str] = None,
    district_id: Optional[str] = None,
):
    ensure_fresh_caches()
    payload = _climate_summary_payload(
        year,
        month,
        normalize_province_param(province),
        normalize_district_param(district_id),
    )
    return build_http_response(payload, request, max_age=300)


# ==========================================
# 2. MONTHLY CLIMATE TREND
# ==========================================

@router.get("/monthly-trend")
def monthly_climate_trend(
    request: Request,
    year: int = Query(default=2025, ge=2018, le=2025),
    province: Optional[str] = None,
    district_id: Optional[str] = None,
):
    ensure_fresh_caches()
    payload = _monthly_climate_trend_payload(
        year,
        normalize_province_param(province),
        normalize_district_param(district_id),
    )
    return build_http_response(payload, request, max_age=300)


# ==========================================
# 3. DISTRICT CLIMATE DATA
# ==========================================

@router.get("/districts")
def district_climate(
    request: Request,
    year: int = Query(default=2025, ge=2018, le=2025),
    month: int = Query(default=9, ge=1, le=12),
    province: Optional[str] = None,
    district_id: Optional[str] = None,
):
    ensure_fresh_caches()
    payload = _district_climate_payload(
        year,
        month,
        normalize_province_param(province),
        normalize_district_param(district_id),
    )
    return build_http_response(payload, request, max_age=300)


# ==========================================
# 4. CLIMATE CORRELATION
# ==========================================

@router.get("/correlation")
def climate_correlation(
    request: Request,
    year: Optional[int] = Query(default=None, ge=2018, le=2025),
    province: Optional[str] = None,
    district_id: Optional[str] = None,
):
    ensure_fresh_caches()
    payload = _correlation_payload(
        year,
        normalize_province_param(province),
        normalize_district_param(district_id),
    )
    return build_http_response(payload, request, max_age=300)


# ==========================================
# 5. ENSO ANALYSIS
# ==========================================

@router.get("/enso")
def enso_analysis(
    request: Request,
    year: Optional[int] = Query(default=None, ge=2018, le=2025),
):
    ensure_fresh_caches()
    payload = _enso_payload(year)
    return build_http_response(payload, request, max_age=3600)
