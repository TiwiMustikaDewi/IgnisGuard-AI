from __future__ import annotations

from functools import lru_cache
import json
from typing import Optional

from fastapi import APIRouter, Query, Request

from backend.services.data_service import (
    CachedPayload,
    build_geojson_payload,
    build_http_response,
    df_to_json_bytes,
    ensure_fresh_caches,
    filter_master_data,
    filter_prediction_data,
    get_boundaries_cached_payload,
    make_cached_payload,
    normalize_district_param,
    normalize_province_param,
    register_cache,
)


router = APIRouter(
    prefix="/api/geospatial",
    tags=["Geospatial Intelligence"],
)


def _compute_district_hotspots_df(
    year: int,
    month: Optional[int],
    province_norm: Optional[str] = None,
    district_id_norm: Optional[str] = None,
):
    df = filter_master_data(
        year=year,
        month=month,
        district_id=district_id_norm,
        province=province_norm,
    )
    if df.empty:
        return df

    grouped = df.groupby(["district_id", "district_name"], as_index=False)
    base = grouped.agg(
        latitude=("latitude", "first"),
        longitude=("longitude", "first"),
        province_name=("province_name", "first"),
        available_months=("hotspot_archive_available", "sum"),
    )
    sums = (
        df.groupby("district_id")[["hotspot_count", "high_confidence_count", "total_frp"]]
        .sum(min_count=1)
        .reset_index()
    )
    result = base.merge(sums, on="district_id", how="left")
    return result[
        [
            "district_id",
            "district_name",
            "province_name",
            "hotspot_count",
            "high_confidence_count",
            "total_frp",
            "latitude",
            "longitude",
            "available_months",
        ]
    ]


@register_cache
@lru_cache(maxsize=64)
def _hotspots_payload(
    year: int,
    month: Optional[int],
    province_norm: Optional[str],
    district_id_norm: Optional[str],
) -> CachedPayload:
    result = _compute_district_hotspots_df(
        year=year,
        month=month,
        province_norm=province_norm,
        district_id_norm=district_id_norm,
    )
    if result.empty:
        return make_cached_payload(b"[]")
    return make_cached_payload(df_to_json_bytes(result))


@register_cache
@lru_cache(maxsize=24)
def _hotspot_map_payload(year: int, month: Optional[int]) -> CachedPayload:
    records_bytes = _hotspots_payload(year, month, None, None).raw_bytes
    records = json.loads(records_bytes.decode("utf-8"))
    lookup = {str(row["district_id"]): row for row in records}

    matched = 0

    def on_match(props: dict, record: dict) -> None:
        nonlocal matched
        props.update(record)
        props["data_matched"] = True
        matched += 1

    def on_miss(props: dict) -> None:
        props["hotspot_count"] = None
        props["data_matched"] = False

    metadata = {
        "year": year,
        "month": month,
        "matched_features": len(lookup),
        "total_features": 519,
        "source": "NASA FIRMS and GeoBoundaries",
        "unit": "Satellite hotspot detections",
    }

    payload = build_geojson_payload(lookup, on_match, on_miss, metadata)
    # Verify actual matched count matches metadata cleanly
    if matched != metadata["matched_features"]:
        metadata["matched_features"] = matched
        payload = build_geojson_payload(lookup, on_match, on_miss, metadata)
    return payload


@register_cache
@lru_cache(maxsize=12)
def _prediction_map_payload(month: int) -> CachedPayload:
    df = filter_prediction_data(month=month)
    records = json.loads(df_to_json_bytes(df).decode("utf-8"))
    lookup = {str(row["district_id"]): row for row in records}

    matched = 0

    def on_match(props: dict, record: dict) -> None:
        nonlocal matched
        props.update(record)
        props["data_matched"] = True
        matched += 1

    def on_miss(props: dict) -> None:
        props["predicted_label"] = None
        props["probability_high"] = None
        props["data_matched"] = False

    metadata = {
        "year": 2025,
        "month": month,
        "model": "XGBoost",
        "mode": "Historical evaluation",
        "matched_features": len(lookup),
        "total_features": 519,
        "score_calibrated": False,
    }
    return build_geojson_payload(lookup, on_match, on_miss, metadata)


@register_cache
@lru_cache(maxsize=32)
def _district_directory_payload(province_norm: Optional[str]) -> CachedPayload:
    df = filter_master_data(year=2025, month=1, province=province_norm)
    if df.empty:
        return make_cached_payload(b"[]")

    result = (
        df[["district_id", "district_name", "province_name", "latitude", "longitude"]]
        .drop_duplicates(subset=["district_id"])
        .sort_values("district_name")
    )
    return make_cached_payload(df_to_json_bytes(result))


# ==========================================
# 1. DISTRICT BOUNDARIES
# ==========================================

@router.get("/boundaries")
def district_boundaries(request: Request):
    ensure_fresh_caches()
    return build_http_response(
        get_boundaries_cached_payload(),
        request,
        max_age=86400,
    )


# ==========================================
# 2. DISTRICT HOTSPOT STATISTICS
# ==========================================

@router.get("/hotspots")
def district_hotspots(
    request: Request,
    year: int = Query(default=2025, ge=2018, le=2025),
    month: Optional[int] = Query(default=None, ge=1, le=12),
    province: Optional[str] = None,
    district_id: Optional[str] = None,
):
    ensure_fresh_caches()
    payload = _hotspots_payload(
        year,
        month,
        normalize_province_param(province),
        normalize_district_param(district_id),
    )
    return build_http_response(payload, request, max_age=300)


# ==========================================
# 3. HOTSPOT CHOROPLETH MAP
# ==========================================

@router.get("/hotspot-map")
def hotspot_map(
    request: Request,
    year: int = Query(default=2025, ge=2018, le=2025),
    month: Optional[int] = Query(default=None, ge=1, le=12),
):
    ensure_fresh_caches()
    payload = _hotspot_map_payload(year, month)
    return build_http_response(payload, request, max_age=300)


# ==========================================
# 4. HISTORICAL PREDICTION MAP
# ==========================================

@router.get("/prediction-map")
def prediction_map(
    request: Request,
    month: int = Query(default=9, ge=1, le=12),
):
    ensure_fresh_caches()
    payload = _prediction_map_payload(month)
    return build_http_response(payload, request, max_age=600)


# ==========================================
# 5. DISTRICT DIRECTORY
# ==========================================

@router.get("/districts")
def district_directory(
    request: Request,
    province: Optional[str] = None,
):
    ensure_fresh_caches()
    payload = _district_directory_payload(normalize_province_param(province))
    return build_http_response(payload, request, max_age=3600)
