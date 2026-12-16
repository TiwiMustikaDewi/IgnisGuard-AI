
from copy import deepcopy
from typing import Optional

from fastapi import APIRouter, Query

from backend.services.data_service import (
    get_boundaries,
    filter_master_data,
    filter_prediction_data,
    dataframe_to_records
)


router = APIRouter(
    prefix="/api/geospatial",
    tags=["Geospatial Intelligence"]
)


# ==========================================
# 1. DISTRICT BOUNDARIES
# ==========================================

@router.get("/boundaries")
def district_boundaries():

    return get_boundaries()


# ==========================================
# 2. DISTRICT HOTSPOT STATISTICS
# ==========================================

@router.get("/hotspots")
def district_hotspots(

    year: int = Query(
        default=2025,
        ge=2018,
        le=2025
    ),

    month: Optional[int] = Query(
        default=None,
        ge=1,
        le=12
    )

):

    df = filter_master_data(
        year=year,
        month=month
    )

    result = (
        df.groupby(
            ["district_id", "district_name"],
            as_index=False
        )
        .agg(
            hotspot_count=(
                "hotspot_count",
                lambda x: x.sum(min_count=1)
            ),

            high_confidence_count=(
                "high_confidence_count",
                lambda x: x.sum(min_count=1)
            ),

            total_frp=(
                "total_frp",
                lambda x: x.sum(min_count=1)
            ),

            latitude=("latitude", "first"),

            longitude=("longitude", "first"),

            available_months=(
                "hotspot_archive_available",
                "sum"
            )
        )
    )

    return dataframe_to_records(result)


# ==========================================
# 3. HOTSPOT CHOROPLETH MAP
# ==========================================

@router.get("/hotspot-map")
def hotspot_map(

    year: int = Query(
        default=2025,
        ge=2018,
        le=2025
    ),

    month: Optional[int] = Query(
        default=None,
        ge=1,
        le=12
    )

):

    records = district_hotspots(
        year=year,
        month=month
    )

    lookup = {
        str(row["district_id"]): row
        for row in records
    }

    geojson = deepcopy(get_boundaries())

    matched = 0

    for feature in geojson["features"]:

        properties = feature["properties"]

        district_id = str(
            properties.get("shapeID")
        )

        record = lookup.get(district_id)

        if record is not None:

            properties.update(record)

            matched += 1

        else:

            properties["hotspot_count"] = None

        properties["data_matched"] = (
            record is not None
        )

    geojson["metadata"] = {

        "year": year,

        "month": month,

        "matched_features": matched,

        "total_features": len(
            geojson["features"]
        ),

        "source": "NASA FIRMS and GeoBoundaries",

        "unit": "Satellite hotspot detections"
    }

    return geojson


# ==========================================
# 4. HISTORICAL PREDICTION MAP
# ==========================================

@router.get("/prediction-map")
def prediction_map(

    month: int = Query(
        default=9,
        ge=1,
        le=12
    )

):

    df = filter_prediction_data(
        month=month
    )

    records = dataframe_to_records(df)

    lookup = {
        str(row["district_id"]): row
        for row in records
    }

    geojson = deepcopy(get_boundaries())

    matched = 0

    for feature in geojson["features"]:

        properties = feature["properties"]

        district_id = str(
            properties.get("shapeID")
        )

        record = lookup.get(district_id)

        if record is not None:

            properties.update(record)

            matched += 1

        else:

            properties["predicted_label"] = None

            properties["probability_high"] = None

        properties["data_matched"] = (
            record is not None
        )

    geojson["metadata"] = {

        "year": 2025,

        "month": month,

        "model": "XGBoost",

        "mode": "Historical evaluation",

        "matched_features": matched,

        "total_features": len(
            geojson["features"]
        ),

        "score_calibrated": False
    }

    return geojson


# ==========================================
# 5. DISTRICT DIRECTORY
# ==========================================

@router.get("/districts")
def district_directory():

    df = filter_master_data(
        year=2025,
        month=1
    )

    result = df[
        [
            "district_id",
            "district_name",
            "latitude",
            "longitude"
        ]
    ].drop_duplicates(
        subset=["district_id"]
    )

    result = result.sort_values(
        "district_name"
    )

    return dataframe_to_records(result)
