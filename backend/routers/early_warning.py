from __future__ import annotations

from functools import lru_cache
from typing import Literal, Optional

from fastapi import APIRouter, Query, Request

from backend.services.data_service import (
    CachedPayload,
    build_http_response,
    df_to_json_bytes,
    encode_json_bytes,
    ensure_fresh_caches,
    filter_prediction_data,
    make_cached_payload,
    normalize_district_param,
    normalize_province_param,
    province_to_island,
    register_cache,
)


router = APIRouter(
    prefix="/api/early-warning",
    tags=["Early Warning"],
)


@register_cache
@lru_cache(maxsize=64)
def _early_warning_summary_payload(
    month: int,
    province_norm: Optional[str],
    district_id_norm: Optional[str],
) -> CachedPayload:
    df = filter_prediction_data(
        month=month,
        district_id=district_id_norm,
        province=province_norm,
    )
    distribution = df["predicted_label"].value_counts().to_dict()
    payload = {
        "year": 2025,
        "month": month,
        "mode": "Historical evaluation",
        "model": "XGBoost",
        "decision_threshold": 0.30,
        "total_districts": len(df),
        "low": int(distribution.get("Low", 0)),
        "moderate": int(distribution.get("Moderate", 0)),
        "high": int(distribution.get("High", 0)),
        "actual_high": int((df["actual_class"] == 2).sum()),
        "missed_high": int(df["missed_high"].sum()),
        "false_high_alerts": int(df["false_high_alert"].sum()),
    }
    return make_cached_payload(encode_json_bytes(payload))


@register_cache
@lru_cache(maxsize=64)
def _predictions_payload(
    month: int,
    activity_class: Optional[str],
    district_id_norm: Optional[str],
    province_norm: Optional[str],
) -> CachedPayload:
    df = filter_prediction_data(
        month=month,
        district_id=district_id_norm,
        activity_class=activity_class,
        province=province_norm,
    )
    if df.empty:
        return make_cached_payload(b"[]")
    df = df.sort_values("probability_high", ascending=False)
    return make_cached_payload(df_to_json_bytes(df))


@register_cache
@lru_cache(maxsize=64)
def _priority_districts_payload(
    month: int,
    limit: int,
    province_norm: Optional[str],
    activity_class: Optional[str],
) -> CachedPayload:
    df = filter_prediction_data(
        month=month,
        activity_class=activity_class,
        province=province_norm,
    )
    if df.empty:
        return make_cached_payload(b"[]")
    df = df.sort_values("probability_high", ascending=False).head(limit)
    return make_cached_payload(df_to_json_bytes(df))


@router.get("/summary")
def early_warning_summary(
    request: Request,
    month: int = Query(default=9, ge=1, le=12),
    province: Optional[str] = None,
    district_id: Optional[str] = None,
):
    ensure_fresh_caches()
    payload = _early_warning_summary_payload(
        month,
        normalize_province_param(province),
        normalize_district_param(district_id),
    )
    return build_http_response(payload, request, max_age=600)


@router.get("/predictions")
def predictions(
    request: Request,
    month: int = Query(default=9, ge=1, le=12),
    activity_class: Optional[Literal["Low", "Moderate", "High"]] = None,
    district_id: Optional[str] = None,
    province: Optional[str] = None,
):
    ensure_fresh_caches()
    payload = _predictions_payload(
        month,
        activity_class,
        normalize_district_param(district_id),
        normalize_province_param(province),
    )
    return build_http_response(payload, request, max_age=600)


@register_cache
@lru_cache(maxsize=64)
def _island_breakdown_payload(
    month: Optional[int],
    island_filter: Optional[str],
) -> CachedPayload:
    df = filter_prediction_data(month=month).copy()
    if df.empty:
        return make_cached_payload(encode_json_bytes({"month": month, "islands": [], "districts": []}))

    df["island"] = df["province_name"].map(province_to_island)
    df["actual_high"] = (df["actual_class"] == 2).astype(int)
    df["predicted_high"] = (df["predicted_label"] == "High").astype(int)
    df["true_high"] = ((df["actual_class"] == 2) & (df["predicted_label"] == "High")).astype(int)

    isl_agg = (
        df.groupby("island", as_index=False)
        .agg(
            district_count=("district_id", "nunique"),
            observations=("district_id", "count"),
            actual_high=("actual_high", "sum"),
            predicted_high=("predicted_high", "sum"),
            true_high=("true_high", "sum"),
            missed_high=("missed_high", "sum"),
            false_high_alerts=("false_high_alert", "sum"),
            actual_hotspot_count=("actual_hotspot_count", "sum"),
        )
        .sort_values(["actual_hotspot_count", "actual_high"], ascending=False)
    )

    islands = []
    for _, row in isl_agg.iterrows():
        act_h = int(row["actual_high"])
        pred_h = int(row["predicted_high"])
        tp_h = int(row["true_high"])
        islands.append(
            {
                "island": str(row["island"]),
                "district_count": int(row["district_count"]),
                "observations": int(row["observations"]),
                "actual_high": act_h,
                "predicted_high": pred_h,
                "true_high": tp_h,
                "missed_high": int(row["missed_high"]),
                "false_high_alerts": int(row["false_high_alerts"]),
                "recall_high": round(tp_h / act_h, 4) if act_h > 0 else None,
                "precision_high": round(tp_h / pred_h, 4) if pred_h > 0 else None,
                "actual_hotspot_count": int(row["actual_hotspot_count"]),
            }
        )

    scoped = df if not island_filter else df[df["island"].str.casefold() == island_filter.strip().casefold()]
    dist_agg = (
        scoped.groupby(["district_id", "district_name", "island"], as_index=False)
        .agg(
            province_name=("province_name", "first"),
            actual_high=("actual_high", "sum"),
            predicted_high=("predicted_high", "sum"),
            true_high=("true_high", "sum"),
            missed_high=("missed_high", "sum"),
            false_high_alerts=("false_high_alert", "sum"),
            actual_hotspot_count=("actual_hotspot_count", "sum"),
            probability_high=("probability_high", "max"),
            predicted_label=("predicted_label", "last"),
            actual_label=("actual_label", "last"),
        )
        .sort_values(
            ["actual_high", "predicted_high", "actual_hotspot_count"],
            ascending=False,
        )
    )

    districts = []
    for _, row in dist_agg.iterrows():
        districts.append(
            {
                "district_id": str(row["district_id"]),
                "district_name": str(row["district_name"]),
                "province_name": None if str(row["province_name"]) in ("nan", "None") else str(row["province_name"]),
                "island": str(row["island"]),
                "actual_high": int(row["actual_high"]),
                "predicted_high": int(row["predicted_high"]),
                "true_high": int(row["true_high"]),
                "missed_high": int(row["missed_high"]),
                "false_high_alerts": int(row["false_high_alerts"]),
                "actual_hotspot_count": int(row["actual_hotspot_count"]),
                "probability_high": round(float(row["probability_high"]), 4),
                "predicted_label": str(row["predicted_label"]),
                "actual_label": str(row["actual_label"]),
            }
        )

    payload = {
        "year": 2025,
        "month": month,
        "islands": islands,
        "districts": districts,
    }
    return make_cached_payload(encode_json_bytes(payload))


@router.get("/island-breakdown")
def island_breakdown(
    request: Request,
    month: Optional[int] = Query(default=None, ge=1, le=12),
    island: Optional[str] = None,
):
    ensure_fresh_caches()
    payload = _island_breakdown_payload(
        month,
        island.strip() if island and island.strip() else None,
    )
    return build_http_response(payload, request, max_age=600)


@router.get("/priority-districts")
def priority_districts(
    request: Request,
    month: int = Query(default=9, ge=1, le=12),
    limit: int = Query(default=20, ge=1, le=519),
    province: Optional[str] = None,
    activity_class: Optional[Literal["Low", "Moderate", "High"]] = "High",
):
    ensure_fresh_caches()
    payload = _priority_districts_payload(
        month,
        limit,
        normalize_province_param(province),
        activity_class,
    )
    return build_http_response(payload, request, max_age=600)
