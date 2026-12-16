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
    get_evaluation_summary,
    get_master_data,
    make_cached_payload,
    normalize_district_param,
    normalize_province_param,
    province_to_island,
    register_cache,
)


router = APIRouter(
    prefix="/api/overview",
    tags=["Overview"],
)


def _safe_mean(series: pd.Series, digits: int = 2) -> Optional[float]:
    val = series.mean()
    if pd.isna(val):
        return None
    return round(float(val), digits)


@register_cache
@lru_cache(maxsize=64)
def _overview_summary_payload(
    year: int,
    province_norm: Optional[str],
    district_id_norm: Optional[str],
) -> CachedPayload:
    df = filter_master_data(
        year=year,
        district_id=district_id_norm,
        province=province_norm,
    )
    available = df[df["hotspot_archive_available"]]
    evaluation = get_evaluation_summary()
    metrics = evaluation["test_metrics"]

    payload = {
        "year": year,
        "total_hotspots": int(available["hotspot_count"].sum()) if not available.empty else 0,
        "high_confidence_hotspots": int(available["high_confidence_count"].sum()) if not available.empty else 0,
        "district_features": int(df["district_id"].nunique()),
        "districts_with_detections": int(
            available.loc[available["hotspot_count"] > 0, "district_id"].nunique()
        ) if not available.empty else 0,
        "available_months": int(available["month"].nunique()) if not available.empty else 0,
        "mean_temperature": _safe_mean(df["T2M"], 2),
        "mean_humidity": _safe_mean(df["RH2M"], 2),
        "mean_monthly_rainfall": _safe_mean(df["rainfall_monthly_mm"], 2),
        "model_accuracy": metrics["accuracy"],
        "model_high_recall": metrics["high_recall"],
        "model_high_f2": metrics["high_f2"],
        "model_roc_auc": metrics["high_roc_auc"],
        "model_evaluation_year": 2025,
        "selected_model": evaluation["selected_model"],
    }
    return make_cached_payload(encode_json_bytes(payload))


@register_cache
@lru_cache(maxsize=32)
def _yearly_trend_payload(
    province_norm: Optional[str],
    district_id_norm: Optional[str],
) -> CachedPayload:
    if province_norm is None and district_id_norm is None:
        df = get_master_data()
    else:
        df = filter_master_data(
            district_id=district_id_norm,
            province=province_norm,
        )

    df = df[df["hotspot_archive_available"]]
    if df.empty:
        return make_cached_payload(b"[]")

    result = (
        df.groupby("year", as_index=False)
        .agg(
            hotspot_count=("hotspot_count", "sum"),
            high_confidence_count=("high_confidence_count", "sum"),
            mean_temperature=("T2M", "mean"),
            mean_humidity=("RH2M", "mean"),
            mean_monthly_rainfall=("rainfall_monthly_mm", "mean"),
            available_months=("month", "nunique"),
        )
    )
    return make_cached_payload(df_to_json_bytes(result))


@register_cache
@lru_cache(maxsize=64)
def _monthly_trend_payload(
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

    grouped = df.groupby("month", as_index=False)
    result = grouped.agg(
        mean_temperature=("T2M", "mean"),
        mean_humidity=("RH2M", "mean"),
        mean_monthly_rainfall=("rainfall_monthly_mm", "mean"),
        archive_available=("hotspot_archive_available", "all"),
    )
    hotspot_sums = (
        df.groupby("month")["hotspot_count"]
        .sum(min_count=1)
        .reset_index(name="hotspot_count")
    )
    result = result.merge(hotspot_sums, on="month", how="left")
    result = result[
        [
            "month",
            "hotspot_count",
            "mean_temperature",
            "mean_humidity",
            "mean_monthly_rainfall",
            "archive_available",
        ]
    ]
    return make_cached_payload(df_to_json_bytes(result))


@register_cache
@lru_cache(maxsize=64)
def _top_districts_payload(
    year: int,
    limit: int,
    province_norm: Optional[str],
) -> CachedPayload:
    df = filter_master_data(year=year, province=province_norm)
    df = df[df["hotspot_archive_available"]]
    if df.empty:
        return make_cached_payload(b"[]")

    result = (
        df.groupby(["district_id", "district_name"], as_index=False)
        .agg(
            hotspot_count=("hotspot_count", "sum"),
            high_confidence_count=("high_confidence_count", "sum"),
            latitude=("latitude", "first"),
            longitude=("longitude", "first"),
            province_name=("province_name", "first"),
        )
        .sort_values("hotspot_count", ascending=False)
        .head(limit)
    )
    return make_cached_payload(df_to_json_bytes(result))


@router.get("/summary")
def overview_summary(
    request: Request,
    year: int = Query(default=2025, ge=2018, le=2025),
    province: Optional[str] = None,
    district_id: Optional[str] = None,
):
    ensure_fresh_caches()
    payload = _overview_summary_payload(
        year,
        normalize_province_param(province),
        normalize_district_param(district_id),
    )
    return build_http_response(payload, request, max_age=300)


@router.get("/yearly-trend")
def yearly_trend(
    request: Request,
    province: Optional[str] = None,
    district_id: Optional[str] = None,
):
    ensure_fresh_caches()
    payload = _yearly_trend_payload(
        normalize_province_param(province),
        normalize_district_param(district_id),
    )
    return build_http_response(payload, request, max_age=600)


@router.get("/monthly-trend")
def monthly_trend(
    request: Request,
    year: int = Query(default=2025, ge=2018, le=2025),
    province: Optional[str] = None,
    district_id: Optional[str] = None,
):
    ensure_fresh_caches()
    payload = _monthly_trend_payload(
        year,
        normalize_province_param(province),
        normalize_district_param(district_id),
    )
    return build_http_response(payload, request, max_age=300)


_DRIVER_META = [
    ("rainfall_monthly_mm", "Curah Hujan Bulanan", "mm", "Hujan yang minim membuat serasah dan lahan mudah mengering."),
    ("GWETTOP", "Kebasahan Tanah Permukaan", "skala 0–1", "Lapisan tanah atas yang kering meningkatkan kerentanan sulutan api."),
    ("GWETROOT", "Kebasahan Tanah Zona Akar", "skala 0–1", "Defisit air tanah dalam menandakan kekeringan musim kemarau panjang."),
    ("T2M_MAX", "Suhu Udara Maksimum", "°C", "Suhu siang yang tinggi mempercepat penguapan vegetasi dan gambut."),
    ("RH2M", "Kelembapan Relatif Udara", "%", "Udara kering (kelembapan rendah) memudahkan rambatan api permukaan."),
    ("WS10M", "Kecepatan Angin (10m)", "m/s", "Angin kencang membantu penyebaran percikan bara api antarlahan."),
]


@register_cache
@lru_cache(maxsize=64)
def _overview_insights_payload(
    year: int,
    month: Optional[int],
    province_norm: Optional[str],
    district_id_norm: Optional[str],
) -> CachedPayload:
    scoped_all_years = filter_master_data(
        district_id=district_id_norm,
        province=province_norm,
    )
    avail_all = scoped_all_years[scoped_all_years["hotspot_archive_available"]]

    worst_year = None
    quietest_year = None
    worst_vs_quietest_ratio = None
    yoy_change_pct = None
    prev_year_hotspots = None

    if not avail_all.empty:
        yr_sums = avail_all.groupby("year")["hotspot_count"].sum().sort_values(ascending=False)
        wy = int(yr_sums.index[0])
        qy = int(yr_sums.index[-1])
        w_cnt = int(yr_sums.iloc[0])
        q_cnt = int(yr_sums.iloc[-1])
        worst_year = {"year": wy, "hotspot_count": w_cnt}
        quietest_year = {"year": qy, "hotspot_count": q_cnt}
        if q_cnt > 0:
            worst_vs_quietest_ratio = round(w_cnt / q_cnt, 1)

        if year > 2018 and (year - 1) in yr_sums.index:
            prev_cnt = int(yr_sums.loc[year - 1])
            curr_cnt = int(yr_sums.get(year, 0))
            prev_year_hotspots = prev_cnt
            if prev_cnt > 0:
                yoy_change_pct = round(((curr_cnt - prev_cnt) / prev_cnt) * 100, 1)

    df_year = filter_master_data(
        year=year,
        month=month,
        district_id=district_id_norm,
        province=province_norm,
    )
    avail_year = df_year[df_year["hotspot_archive_available"]]
    total_year_hotspots = int(avail_year["hotspot_count"].sum()) if not avail_year.empty else 0

    top_district = None
    top_province = None
    islands = []

    if not avail_year.empty:
        d_grp = (
            avail_year.groupby(["district_id", "district_name"], as_index=False)
            .agg(
                hotspot_count=("hotspot_count", "sum"),
                province_name=("province_name", "first"),
            )
            .sort_values("hotspot_count", ascending=False)
        )
        if not d_grp.empty:
            top_row = d_grp.iloc[0]
            cnt = int(top_row["hotspot_count"])
            top_district = {
                "district_id": str(top_row["district_id"]),
                "district_name": str(top_row["district_name"]),
                "province_name": None if pd.isna(top_row["province_name"]) else str(top_row["province_name"]),
                "island": province_to_island(top_row["province_name"]),
                "hotspot_count": cnt,
                "share_pct": round((cnt / total_year_hotspots) * 100, 1) if total_year_hotspots > 0 else 0.0,
            }

        p_avail = avail_year.dropna(subset=["province_name"])
        if not p_avail.empty:
            p_grp = (
                p_avail.groupby("province_name", as_index=False)["hotspot_count"]
                .sum()
                .sort_values("hotspot_count", ascending=False)
            )
            p_row = p_grp.iloc[0]
            pcnt = int(p_row["hotspot_count"])
            top_province = {
                "province_name": str(p_row["province_name"]),
                "island": province_to_island(p_row["province_name"]),
                "hotspot_count": pcnt,
                "share_pct": round((pcnt / total_year_hotspots) * 100, 1) if total_year_hotspots > 0 else 0.0,
            }

        isl_df = avail_year.copy()
        isl_df["island"] = isl_df["province_name"].map(province_to_island)
        isl_grp = (
            isl_df.groupby("island", as_index=False)
            .agg(
                hotspot_count=("hotspot_count", "sum"),
                district_count=("district_id", "nunique"),
            )
            .sort_values("hotspot_count", ascending=False)
        )
        for _, row in isl_grp.iterrows():
            icnt = int(row["hotspot_count"])
            islands.append(
                {
                    "island": str(row["island"]),
                    "hotspot_count": icnt,
                    "district_count": int(row["district_count"]),
                    "share_pct": round((icnt / total_year_hotspots) * 100, 1) if total_year_hotspots > 0 else 0.0,
                }
            )

    drivers = []
    driver_df = avail_all if month is None else avail_year
    if not driver_df.empty and driver_df["hotspot_count"].nunique() > 1:
        cols = [meta[0] for meta in _DRIVER_META if meta[0] in driver_df.columns]
        if cols:
            corrs = driver_df[cols + ["hotspot_count"]].corr(method="spearman")["hotspot_count"]
            for var, label, unit, desc in _DRIVER_META:
                if var not in corrs.index:
                    continue
                val = corrs.loc[var]
                mean_v = (avail_year if not avail_year.empty else driver_df)[var].mean()
                corr_clean = None if pd.isna(val) else round(float(val), 3)
                mean_clean = None if pd.isna(mean_v) else round(float(mean_v), 2)
                drivers.append(
                    {
                        "variable": var,
                        "label": label,
                        "unit": unit,
                        "correlation": corr_clean,
                        "abs_correlation": abs(corr_clean) if corr_clean is not None else 0.0,
                        "mean_value": mean_clean,
                        "explanation": desc,
                    }
                )
            drivers.sort(key=lambda item: item["abs_correlation"], reverse=True)

    payload = {
        "year": year,
        "month": month,
        "total_hotspots_period": total_year_hotspots,
        "prev_year_hotspots": prev_year_hotspots,
        "yoy_change_pct": yoy_change_pct,
        "worst_year": worst_year,
        "quietest_year": quietest_year,
        "worst_vs_quietest_ratio": worst_vs_quietest_ratio,
        "top_district_year": top_district,
        "top_province_year": top_province,
        "islands": islands,
        "drivers": drivers[:5],
    }
    return make_cached_payload(encode_json_bytes(payload))


@router.get("/insights")
def overview_insights(
    request: Request,
    year: int = Query(default=2025, ge=2018, le=2025),
    month: Optional[int] = Query(default=None, ge=1, le=12),
    province: Optional[str] = None,
    district_id: Optional[str] = None,
):
    ensure_fresh_caches()
    payload = _overview_insights_payload(
        year,
        month,
        normalize_province_param(province),
        normalize_district_param(district_id),
    )
    return build_http_response(payload, request, max_age=300)


@router.get("/top-districts")
def top_districts(
    request: Request,
    year: int = Query(default=2025, ge=2018, le=2025),
    limit: int = Query(default=10, ge=1, le=100),
    province: Optional[str] = None,
):
    ensure_fresh_caches()
    payload = _top_districts_payload(
        year,
        limit,
        normalize_province_param(province),
    )
    return build_http_response(payload, request, max_age=300)
