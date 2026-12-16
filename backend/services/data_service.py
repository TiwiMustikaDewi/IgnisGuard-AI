from __future__ import annotations

from dataclasses import dataclass
from functools import lru_cache
import gzip
import hashlib
import json
from pathlib import Path
from typing import Any, Callable, Optional

from fastapi import Request, Response
import pandas as pd


BASE_DIR = Path(__file__).resolve().parents[2]
DATA_DIR = BASE_DIR / "data" / "processed"
RAW_DIR = BASE_DIR / "data" / "raw"
ML_DIR = BASE_DIR / "machine-learning"
MODEL_DIR = ML_DIR / "models"
EVAL_DIR = ML_DIR / "evaluation"

RUNTIME_FILES = (
    DATA_DIR / "ignisguard_master_dataset.parquet",
    EVAL_DIR / "best_model_test_predictions.parquet",
    DATA_DIR / "population_boundary_matched.parquet",
    DATA_DIR / "population_bps_2025.csv",
    DATA_DIR / "enso_monthly_2018_2025.csv",
    DATA_DIR / "indonesia_boundaries_optimized.geojson",
    EVAL_DIR / "model_evaluation_summary.json",
    EVAL_DIR / "xgboost_feature_importance.csv",
    EVAL_DIR / "xgboost_roc_curve.csv",
    EVAL_DIR / "xgboost_pr_curve.csv",
)

_CACHE_REGISTRY: list[Callable[[], None]] = []
_LAST_VERSION: Optional[tuple[tuple[int, int], ...]] = None


def register_cache(func: Callable[..., Any]) -> Callable[..., Any]:
    """Register an lru_cache-decorated function for dataset-change invalidation."""
    if hasattr(func, "cache_clear"):
        _CACHE_REGISTRY.append(func.cache_clear)
    return func


def _compute_dataset_version() -> tuple[tuple[int, int], ...]:
    signature = []
    for path in RUNTIME_FILES:
        if path.exists():
            st = path.stat()
            signature.append((st.st_mtime_ns, st.st_size))
        else:
            signature.append((0, 0))
    return tuple(signature)


def ensure_fresh_caches() -> tuple[tuple[int, int], ...]:
    """Invalidate registered caches automatically if any runtime dataset changes."""
    global _LAST_VERSION
    version = _compute_dataset_version()
    if _LAST_VERSION is not None and version != _LAST_VERSION:
        clear_all_caches()
    _LAST_VERSION = version
    return version


def clear_all_caches() -> None:
    """Explicitly clear all registered backend data and response caches."""
    for clear_fn in _CACHE_REGISTRY:
        clear_fn()


# =====================================
# HTTP CACHED PAYLOAD HELPERS
# =====================================

@dataclass(frozen=True)
class CachedPayload:
    raw_bytes: bytes
    gzip_bytes: Optional[bytes]
    etag: str


def encode_json_bytes(data: Any) -> bytes:
    return json.dumps(
        data,
        ensure_ascii=False,
        allow_nan=False,
        separators=(",", ":"),
    ).encode("utf-8")


def df_to_json_bytes(df: pd.DataFrame) -> bytes:
    return df.to_json(
        orient="records",
        date_format="iso",
    ).encode("utf-8")


def make_cached_payload(
    raw_bytes: bytes,
    compress_min_size: int = 1000,
    compress_level: int = 5,
) -> CachedPayload:
    etag = f'"{hashlib.sha256(raw_bytes).hexdigest()[:20]}"'
    gzip_bytes = (
        gzip.compress(raw_bytes, compresslevel=compress_level)
        if len(raw_bytes) >= compress_min_size
        else None
    )
    return CachedPayload(
        raw_bytes=raw_bytes,
        gzip_bytes=gzip_bytes,
        etag=etag,
    )


def build_http_response(
    payload: CachedPayload,
    request: Optional[Request] = None,
    max_age: int = 300,
) -> Response:
    base_headers = {
        "ETag": payload.etag,
        "Cache-Control": f"public, max-age={max_age}",
        "Vary": "Accept-Encoding",
    }

    if request is not None:
        if_none_match = request.headers.get("if-none-match", "")
        if payload.etag in if_none_match:
            return Response(status_code=304, headers=base_headers)

        accept_encoding = request.headers.get("accept-encoding", "")
        if payload.gzip_bytes is not None and "gzip" in accept_encoding.lower():
            return Response(
                content=payload.gzip_bytes,
                media_type="application/json",
                headers={
                    **base_headers,
                    "Content-Encoding": "gzip",
                },
            )

    return Response(
        content=payload.raw_bytes,
        media_type="application/json",
        headers=base_headers,
    )


# =====================================
# DATASET LOADERS
# =====================================

@register_cache
@lru_cache(maxsize=1)
def get_boundary_population_data() -> pd.DataFrame:
    df = pd.read_parquet(
        DATA_DIR / "population_boundary_matched.parquet"
    )
    df["district_id"] = df["district_id"].astype(str)
    return df


@register_cache
@lru_cache(maxsize=1)
def get_matched_population_data() -> pd.DataFrame:
    df = get_boundary_population_data()
    return df[df["population_matched"] == True].copy()  # noqa: E712


@register_cache
@lru_cache(maxsize=1)
def get_province_lookup() -> dict[str, Optional[str]]:
    df = get_boundary_population_data()
    lookup: dict[str, Optional[str]] = {}
    for row in df[["district_id", "province_name"]].itertuples(index=False):
        prov = row.province_name
        lookup[str(row.district_id)] = None if pd.isna(prov) else str(prov)
    return lookup


@register_cache
@lru_cache(maxsize=1)
def get_master_data() -> pd.DataFrame:
    df = pd.read_parquet(
        DATA_DIR / "ignisguard_master_dataset.parquet"
    )
    df["district_id"] = df["district_id"].astype(str)
    df["date"] = pd.to_datetime(df["date"])
    province_lookup = get_province_lookup()
    df["province_name"] = df["district_id"].map(province_lookup)
    return df


@register_cache
@lru_cache(maxsize=1)
def get_prediction_data() -> pd.DataFrame:
    df = pd.read_parquet(
        EVAL_DIR / "best_model_test_predictions.parquet"
    )
    df["district_id"] = df["district_id"].astype(str)
    df["target_date"] = pd.to_datetime(df["target_date"])
    province_lookup = get_province_lookup()
    df["province_name"] = df["district_id"].map(province_lookup)
    return df


@register_cache
@lru_cache(maxsize=1)
def get_population_data() -> pd.DataFrame:
    return pd.read_csv(
        DATA_DIR / "population_bps_2025.csv"
    )


@register_cache
@lru_cache(maxsize=1)
def get_enso_data() -> pd.DataFrame:
    return pd.read_csv(
        DATA_DIR / "enso_monthly_2018_2025.csv"
    )


@register_cache
@lru_cache(maxsize=1)
def get_evaluation_summary() -> dict[str, Any]:
    with open(
        EVAL_DIR / "model_evaluation_summary.json",
        "r",
        encoding="utf-8",
    ) as file:
        return json.load(file)


@register_cache
@lru_cache(maxsize=1)
def get_boundaries_raw_bytes() -> bytes:
    file_path = DATA_DIR / "indonesia_boundaries_optimized.geojson"
    if not file_path.exists():
        raise FileNotFoundError(
            f"Optimized GeoJSON not found: {file_path}"
        )
    return file_path.read_bytes()


@register_cache
@lru_cache(maxsize=1)
def get_boundaries() -> dict[str, Any]:
    return json.loads(get_boundaries_raw_bytes().decode("utf-8"))


@register_cache
@lru_cache(maxsize=1)
def get_boundaries_cached_payload() -> CachedPayload:
    return make_cached_payload(get_boundaries_raw_bytes())


@register_cache
@lru_cache(maxsize=1)
def get_boundaries_template() -> list[tuple[str, dict[str, Any], str]]:
    """Pre-extract static geometry JSON strings so map endpoints never deepcopy polygons."""
    geojson = get_boundaries()
    template: list[tuple[str, dict[str, Any], str]] = []
    for feature in geojson["features"]:
        props = dict(feature["properties"])
        shape_id = str(props.get("shapeID"))
        geometry_json = json.dumps(
            feature["geometry"],
            ensure_ascii=False,
            allow_nan=False,
            separators=(",", ":"),
        )
        template.append((shape_id, props, geometry_json))
    return template


def build_geojson_payload(
    records_by_id: dict[str, dict[str, Any]],
    on_match: Callable[[dict[str, Any], dict[str, Any]], None],
    on_miss: Callable[[dict[str, Any]], None],
    metadata: dict[str, Any],
) -> CachedPayload:
    """Assemble GeoJSON response bytes quickly from cached static geometry slices."""
    template = get_boundaries_template()
    feature_parts: list[str] = []

    for district_id, base_props, geometry_json in template:
        props = dict(base_props)
        record = records_by_id.get(district_id)
        if record is not None:
            on_match(props, record)
        else:
            on_miss(props)

        props_json = json.dumps(
            props,
            ensure_ascii=False,
            allow_nan=False,
            separators=(",", ":"),
        )
        feature_parts.append(
            f'{{"type":"Feature","properties":{props_json},"geometry":{geometry_json}}}'
        )

    metadata_json = json.dumps(
        metadata,
        ensure_ascii=False,
        allow_nan=False,
        separators=(",", ":"),
    )
    raw_str = (
        f'{{"type":"FeatureCollection","metadata":{metadata_json},'
        f'"features":[{",".join(feature_parts)}]}}'
    )
    return make_cached_payload(raw_str.encode("utf-8"))


@register_cache
@lru_cache(maxsize=1)
def get_feature_importance() -> pd.DataFrame:
    return pd.read_csv(
        EVAL_DIR / "xgboost_feature_importance.csv"
    )


@register_cache
@lru_cache(maxsize=1)
def get_roc_curve() -> pd.DataFrame:
    return pd.read_csv(
        EVAL_DIR / "xgboost_roc_curve.csv"
    )


@register_cache
@lru_cache(maxsize=1)
def get_pr_curve() -> pd.DataFrame:
    return pd.read_csv(
        EVAL_DIR / "xgboost_pr_curve.csv"
    )


# =====================================
# JSON CONVERSION
# =====================================

def dataframe_to_records(df: pd.DataFrame) -> list[dict[str, Any]]:
    if df.empty:
        return []
    return json.loads(
        df.to_json(
            orient="records",
            date_format="iso",
        )
    )


# =====================================
# FILTER DATA
# =====================================

def normalize_province_param(province: Optional[str]) -> Optional[str]:
    if province is None:
        return None
    cleaned = province.strip()
    return cleaned.casefold() if cleaned else None


def normalize_district_param(district_id: Optional[str]) -> Optional[str]:
    if district_id is None:
        return None
    cleaned = str(district_id).strip()
    return cleaned if cleaned else None


ISLAND_BY_PROVINCE: dict[str, str] = {
    "ACEH": "Sumatera",
    "SUMATERA UTARA": "Sumatera",
    "SUMATERA BARAT": "Sumatera",
    "RIAU": "Sumatera",
    "KEPULAUAN RIAU": "Sumatera",
    "JAMBI": "Sumatera",
    "SUMATERA SELATAN": "Sumatera",
    "BENGKULU": "Sumatera",
    "LAMPUNG": "Sumatera",
    "KEPULAUAN BANGKA BELITUNG": "Sumatera",
    "BANTEN": "Jawa",
    "DKI JAKARTA": "Jawa",
    "JAWA BARAT": "Jawa",
    "JAWA TENGAH": "Jawa",
    "DI YOGYAKARTA": "Jawa",
    "JAWA TIMUR": "Jawa",
    "KALIMANTAN BARAT": "Kalimantan",
    "KALIMANTAN TENGAH": "Kalimantan",
    "KALIMANTAN SELATAN": "Kalimantan",
    "KALIMANTAN TIMUR": "Kalimantan",
    "KALIMANTAN UTARA": "Kalimantan",
    "SULAWESI UTARA": "Sulawesi",
    "GORONTALO": "Sulawesi",
    "SULAWESI TENGAH": "Sulawesi",
    "SULAWESI BARAT": "Sulawesi",
    "SULAWESI SELATAN": "Sulawesi",
    "SULAWESI TENGGARA": "Sulawesi",
    "BALI": "Bali & Nusa Tenggara",
    "NUSA TENGGARA BARAT": "Bali & Nusa Tenggara",
    "NUSA TENGGARA TIMUR": "Bali & Nusa Tenggara",
    "MALUKU": "Maluku",
    "MALUKU UTARA": "Maluku",
    "PAPUA": "Papua",
    "PAPUA BARAT": "Papua",
    "PAPUA BARAT DAYA": "Papua",
    "PAPUA PEGUNUNGAN": "Papua",
    "PAPUA SELATAN": "Papua",
    "PAPUA TENGAH": "Papua",
}


def province_to_island(province_name: Optional[str]) -> str:
    """Map an Indonesian province name to its major island group cleanly."""
    if province_name is None or pd.isna(province_name):
        return "Non-Administratif"
    key = str(province_name).strip().upper()
    return ISLAND_BY_PROVINCE.get(key, "Non-Administratif")


def filter_master_data(
    year: Optional[int] = None,
    month: Optional[int] = None,
    district_id: Optional[str] = None,
    province: Optional[str] = None,
) -> pd.DataFrame:
    ensure_fresh_caches()
    df = get_master_data()

    mask = pd.Series(True, index=df.index)
    if year is not None:
        mask &= df["year"] == year
    if month is not None:
        mask &= df["month"] == month

    clean_district = normalize_district_param(district_id)
    if clean_district is not None:
        mask &= df["district_id"] == clean_district

    clean_province = normalize_province_param(province)
    if clean_province is not None:
        mask &= df["province_name"].fillna("").str.casefold() == clean_province

    return df.loc[mask]


def filter_prediction_data(
    month: Optional[int] = None,
    district_id: Optional[str] = None,
    activity_class: Optional[str] = None,
    province: Optional[str] = None,
) -> pd.DataFrame:
    ensure_fresh_caches()
    df = get_prediction_data()

    mask = pd.Series(True, index=df.index)
    if month is not None:
        mask &= df["target_month"] == month

    clean_district = normalize_district_param(district_id)
    if clean_district is not None:
        mask &= df["district_id"] == clean_district

    if activity_class is not None:
        mask &= df["predicted_label"] == activity_class

    clean_province = normalize_province_param(province)
    if clean_province is not None:
        mask &= df["province_name"].fillna("").str.casefold() == clean_province

    return df.loc[mask]


def warmup_data_cache() -> None:
    """Preload core datasets and static geospatial templates on server startup."""
    ensure_fresh_caches()
    get_boundary_population_data()
    get_matched_population_data()
    get_province_lookup()
    get_master_data()
    get_prediction_data()
    get_enso_data()
    get_evaluation_summary()
    get_feature_importance()
    get_roc_curve()
    get_pr_curve()
    get_boundaries_cached_payload()
    get_boundaries_template()
