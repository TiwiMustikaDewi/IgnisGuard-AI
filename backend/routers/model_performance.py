from __future__ import annotations

from functools import lru_cache
from typing import Optional

from fastapi import APIRouter, Query, Request
import numpy as np

from backend.services.data_service import (
    CachedPayload,
    build_http_response,
    df_to_json_bytes,
    encode_json_bytes,
    ensure_fresh_caches,
    get_evaluation_summary,
    get_feature_importance,
    get_pr_curve,
    get_roc_curve,
    make_cached_payload,
    register_cache,
)


router = APIRouter(
    prefix="/api/model",
    tags=["Model Performance"],
)


@register_cache
@lru_cache(maxsize=16)
def _summary_section_payload(section: Optional[str]) -> CachedPayload:
    summary = get_evaluation_summary()
    data = summary if section is None else summary[section]
    return make_cached_payload(encode_json_bytes(data))


@register_cache
@lru_cache(maxsize=32)
def _feature_importance_payload(limit: int) -> CachedPayload:
    df = get_feature_importance().head(limit)
    return make_cached_payload(df_to_json_bytes(df))


@register_cache
@lru_cache(maxsize=16)
def _curve_payload(kind: str, max_points: Optional[int]) -> CachedPayload:
    df = get_roc_curve() if kind == "roc" else get_pr_curve()
    if max_points is not None and len(df) > max_points:
        indices = np.unique(np.linspace(0, len(df) - 1, max_points, dtype=int))
        df = df.iloc[indices]
    return make_cached_payload(df_to_json_bytes(df))


@router.get("/summary")
def model_summary(request: Request):
    ensure_fresh_caches()
    return build_http_response(_summary_section_payload(None), request, max_age=86400)


@router.get("/comparison")
def model_comparison(request: Request):
    ensure_fresh_caches()
    return build_http_response(
        _summary_section_payload("model_comparison"),
        request,
        max_age=86400,
    )


@router.get("/confusion-matrix")
def confusion_matrix(request: Request):
    ensure_fresh_caches()
    return build_http_response(
        _summary_section_payload("confusion_matrix"),
        request,
        max_age=86400,
    )


@router.get("/classification-report")
def classification_report(request: Request):
    ensure_fresh_caches()
    return build_http_response(
        _summary_section_payload("classification_report"),
        request,
        max_age=86400,
    )


@router.get("/monthly-performance")
def monthly_performance(request: Request):
    ensure_fresh_caches()
    return build_http_response(
        _summary_section_payload("monthly_performance"),
        request,
        max_age=86400,
    )


@router.get("/feature-importance")
def feature_importance(
    request: Request,
    limit: int = Query(default=15, ge=1, le=79),
):
    ensure_fresh_caches()
    return build_http_response(_feature_importance_payload(limit), request, max_age=86400)


@router.get("/roc-curve")
def roc_curve(
    request: Request,
    max_points: Optional[int] = Query(default=None, ge=50, le=6500),
):
    ensure_fresh_caches()
    return build_http_response(_curve_payload("roc", max_points), request, max_age=86400)


@router.get("/pr-curve")
def precision_recall_curve(
    request: Request,
    max_points: Optional[int] = Query(default=None, ge=50, le=6500),
):
    ensure_fresh_caches()
    return build_http_response(_curve_payload("pr", max_points), request, max_age=86400)
