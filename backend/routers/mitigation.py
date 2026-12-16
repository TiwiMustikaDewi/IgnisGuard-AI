from __future__ import annotations

from functools import lru_cache
import json
from typing import Literal, Optional

from fastapi import APIRouter, HTTPException, Query, Request

from backend.services.data_service import (
    CachedPayload,
    build_geojson_payload,
    build_http_response,
    df_to_json_bytes,
    encode_json_bytes,
    ensure_fresh_caches,
    make_cached_payload,
    normalize_district_param,
    normalize_province_param,
    register_cache,
)
from backend.services.mitigation_service import (
    RECOMMENDATIONS,
    get_demographic_thresholds,
    get_mitigation_data,
    get_mitigation_methodology,
)


router = APIRouter(
    prefix="/api/mitigation",
    tags=["Mitigation Intelligence"],
)


RESPONSE_COLUMNS = [
    "district_id",
    "district_name",
    "province_name",
    "latitude",
    "longitude",
    "target_year",
    "target_month",
    "predicted_class",
    "predicted_label",
    "probability_high",
    "population_matched",
    "population_total",
    "population_children",
    "population_elderly",
    "vulnerable_population",
    "vulnerable_percentage",
    "demographic_class",
    "mitigation_priority",
    "priority_rank",
    "recommended_action",
    "urgency",
    "recommendations",
]


def _filter_mitigation_df(
    month: int,
    priority: Optional[str] = None,
    province_norm: Optional[str] = None,
    district_id_norm: Optional[str] = None,
):
    df = get_mitigation_data(month)
    if priority is not None:
        df = df[df["mitigation_priority"] == priority]
    if province_norm is not None:
        df = df[df["province_name"].fillna("").str.casefold() == province_norm]
    if district_id_norm is not None:
        df = df[df["district_id"] == district_id_norm]
    return df


@register_cache
@lru_cache(maxsize=64)
def _mitigation_summary_payload(
    month: int,
    province_norm: Optional[str],
    district_id_norm: Optional[str],
) -> CachedPayload:
    df = _filter_mitigation_df(
        month=month,
        province_norm=province_norm,
        district_id_norm=district_id_norm,
    )
    counts = df["mitigation_priority"].value_counts().to_dict()

    critical = df[df["mitigation_priority"] == "Critical"]
    high = df[df["mitigation_priority"] == "High"]
    priority_regions = df[df["mitigation_priority"].isin(["High", "Critical"])]

    payload = {
        "year": 2025,
        "month": month,
        "mode": "Historical evaluation",
        "total_features": len(df),
        "matched_districts": int(df["population_matched"].sum()) if not df.empty else 0,
        "low_priority": int(counts.get("Low", 0)),
        "moderate_priority": int(counts.get("Moderate", 0)),
        "high_priority": int(counts.get("High", 0)),
        "critical_priority": int(counts.get("Critical", 0)),
        "unavailable_priority": int(counts.get("Unavailable", 0)),
        "critical_population": int(critical["population_total"].sum()) if not critical.empty else 0,
        "critical_vulnerable_population": int(critical["vulnerable_population"].sum()) if not critical.empty else 0,
        "high_priority_population": int(high["population_total"].sum()) if not high.empty else 0,
        "priority_population": int(priority_regions["population_total"].sum()) if not priority_regions.empty else 0,
        "priority_vulnerable_population": int(priority_regions["vulnerable_population"].sum()) if not priority_regions.empty else 0,
        "demographic_thresholds": get_demographic_thresholds(),
        "interpretation": (
            "Administrative population-based planning priority, "
            "not measured wildfire exposure."
        ),
    }
    return make_cached_payload(encode_json_bytes(payload))


@register_cache
@lru_cache(maxsize=64)
def _mitigation_distribution_payload(
    month: int,
    province_norm: Optional[str],
    district_id_norm: Optional[str],
) -> CachedPayload:
    df = _filter_mitigation_df(
        month=month,
        province_norm=province_norm,
        district_id_norm=district_id_norm,
    )
    categories = ["Low", "Moderate", "High", "Critical", "Unavailable"]
    result = []
    for category in categories:
        group = df[df["mitigation_priority"] == category]
        result.append(
            {
                "priority": category,
                "district_count": len(group),
                "population_total": (
                    None
                    if category == "Unavailable"
                    else (int(group["population_total"].sum()) if not group.empty else 0)
                ),
                "vulnerable_population": (
                    None
                    if category == "Unavailable"
                    else (int(group["vulnerable_population"].sum()) if not group.empty else 0)
                ),
            }
        )
    return make_cached_payload(encode_json_bytes(result))


@register_cache
@lru_cache(maxsize=128)
def _mitigation_districts_payload(
    month: int,
    priority: Optional[str],
    province_norm: Optional[str],
    district_id_norm: Optional[str],
    limit: int,
) -> CachedPayload:
    df = _filter_mitigation_df(
        month=month,
        priority=priority,
        province_norm=province_norm,
        district_id_norm=district_id_norm,
    )
    if df.empty:
        return make_cached_payload(b"[]")
    result = df[RESPONSE_COLUMNS].head(limit)
    return make_cached_payload(df_to_json_bytes(result))


@register_cache
@lru_cache(maxsize=12)
def _mitigation_map_attributes_payload(month: int) -> CachedPayload:
    df = get_mitigation_data(month)
    records_bytes = df_to_json_bytes(df[RESPONSE_COLUMNS])
    records = json.loads(records_bytes.decode("utf-8"))
    payload = {
        "metadata": {
            "year": 2025,
            "month": month,
            "mode": "Historical evaluation",
            "matched_features": len(records),
            "population_matched_features": sum(
                1 for row in records if row.get("population_matched")
            ),
            "total_features": 519,
            "method": "Rule-based mitigation priority matrix",
        },
        "districts": records,
    }
    return make_cached_payload(encode_json_bytes(payload))


@register_cache
@lru_cache(maxsize=12)
def _mitigation_map_payload(month: int) -> CachedPayload:
    df = get_mitigation_data(month)
    records = json.loads(df_to_json_bytes(df[RESPONSE_COLUMNS]).decode("utf-8"))
    lookup = {str(row["district_id"]): row for row in records}

    matched = 0
    population_matched = 0

    def on_match(props: dict, record: dict) -> None:
        nonlocal matched, population_matched
        props.update(record)
        matched += 1
        if record.get("population_matched"):
            population_matched += 1

    def on_miss(props: dict) -> None:
        props["mitigation_priority"] = "Unavailable"
        props["population_total"] = None
        props["population_matched"] = False

    metadata = {
        "year": 2025,
        "month": month,
        "mode": "Historical evaluation",
        "matched_features": len(lookup),
        "population_matched_features": sum(
            1 for row in records if row.get("population_matched")
        ),
        "total_features": 519,
        "method": "Rule-based mitigation priority matrix",
    }
    return build_geojson_payload(lookup, on_match, on_miss, metadata)


@register_cache
@lru_cache(maxsize=1)
def _recommendations_payload() -> CachedPayload:
    data = [
        {"priority": priority, **details}
        for priority, details in RECOMMENDATIONS.items()
    ]
    return make_cached_payload(encode_json_bytes(data))


@register_cache
@lru_cache(maxsize=1)
def _methodology_payload() -> CachedPayload:
    return make_cached_payload(encode_json_bytes(get_mitigation_methodology()))


# ==========================================
# ENDPOINTS
# ==========================================

@router.get("/summary")
def mitigation_summary(
    request: Request,
    month: int = Query(default=9, ge=1, le=12),
    province: Optional[str] = None,
    district_id: Optional[str] = None,
):
    ensure_fresh_caches()
    payload = _mitigation_summary_payload(
        month,
        normalize_province_param(province),
        normalize_district_param(district_id),
    )
    return build_http_response(payload, request, max_age=600)


@router.get("/distribution")
def mitigation_distribution(
    request: Request,
    month: int = Query(default=9, ge=1, le=12),
    province: Optional[str] = None,
    district_id: Optional[str] = None,
):
    ensure_fresh_caches()
    payload = _mitigation_distribution_payload(
        month,
        normalize_province_param(province),
        normalize_district_param(district_id),
    )
    return build_http_response(payload, request, max_age=600)


@router.get("/districts")
def mitigation_districts(
    request: Request,
    month: int = Query(default=9, ge=1, le=12),
    priority: Optional[
        Literal["Low", "Moderate", "High", "Critical", "Unavailable"]
    ] = None,
    province: Optional[str] = None,
    district_id: Optional[str] = None,
    limit: int = Query(default=50, ge=1, le=519),
):
    ensure_fresh_caches()
    payload = _mitigation_districts_payload(
        month,
        priority,
        normalize_province_param(province),
        normalize_district_param(district_id),
        limit,
    )
    return build_http_response(payload, request, max_age=600)


@router.get("/district/{district_id}")
def mitigation_district_detail(
    request: Request,
    district_id: str,
    month: int = Query(default=9, ge=1, le=12),
):
    ensure_fresh_caches()
    df = get_mitigation_data(month)
    result = df[df["district_id"].astype(str) == district_id]
    if result.empty:
        raise HTTPException(status_code=404, detail="District not found")
    records = json.loads(df_to_json_bytes(result[RESPONSE_COLUMNS]).decode("utf-8"))
    payload = make_cached_payload(encode_json_bytes(records[0]))
    return build_http_response(payload, request, max_age=600)


@router.get("/map-attributes")
def mitigation_map_attributes(
    request: Request,
    month: int = Query(default=9, ge=1, le=12),
):
    ensure_fresh_caches()
    return build_http_response(
        _mitigation_map_attributes_payload(month),
        request,
        max_age=600,
    )


@router.get("/map")
def mitigation_map(
    request: Request,
    month: int = Query(default=9, ge=1, le=12),
):
    ensure_fresh_caches()
    return build_http_response(
        _mitigation_map_payload(month),
        request,
        max_age=600,
    )


@router.get("/recommendations")
def recommendation_catalog(request: Request):
    ensure_fresh_caches()
    return build_http_response(_recommendations_payload(), request, max_age=86400)


@router.get("/methodology")
def mitigation_methodology(request: Request):
    ensure_fresh_caches()
    return build_http_response(_methodology_payload(), request, max_age=86400)
