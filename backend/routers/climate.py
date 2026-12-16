
from typing import Optional

from fastapi import APIRouter, Query

from backend.services.data_service import (
    get_enso_data,
    filter_master_data,
    dataframe_to_records
)


router = APIRouter(
    prefix="/api/climate",
    tags=["Climate Intelligence"]
)


CLIMATE_COLUMNS = [

    "T2M",

    "T2M_MAX",

    "T2M_MIN",

    "RH2M",

    "rainfall_monthly_mm",

    "WS10M",

    "GWETTOP",

    "GWETROOT"
]


# ==========================================
# 1. CLIMATE SUMMARY
# ==========================================

@router.get("/summary")
def climate_summary(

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

    result = {

        "year": year,

        "month": month,

        "observations": len(df),

        "district_features": int(
            df["district_id"].nunique()
        ),

        "mean_temperature": round(
            float(df["T2M"].mean()), 2
        ),

        "mean_max_temperature": round(
            float(df["T2M_MAX"].mean()), 2
        ),

        "mean_min_temperature": round(
            float(df["T2M_MIN"].mean()), 2
        ),

        "mean_humidity": round(
            float(df["RH2M"].mean()), 2
        ),

        "mean_monthly_rainfall": round(
            float(
                df["rainfall_monthly_mm"].mean()
            ), 2
        ),

        "mean_wind_speed": round(
            float(df["WS10M"].mean()), 2
        ),

        "mean_surface_soil_wetness": round(
            float(df["GWETTOP"].mean()), 4
        ),

        "mean_root_zone_wetness": round(
            float(df["GWETROOT"].mean()), 4
        ),

        "aggregation":
            "Unweighted mean of district sample points",

        "source": "NASA POWER"
    }

    return result


# ==========================================
# 2. MONTHLY CLIMATE TREND
# ==========================================

@router.get("/monthly-trend")
def monthly_climate_trend(

    year: int = Query(
        default=2025,
        ge=2018,
        le=2025
    )

):

    df = filter_master_data(
        year=year
    )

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

            hotspot_count=(
                "hotspot_count",
                lambda x: x.sum(min_count=1)
            )
        )
    )

    return dataframe_to_records(result)


# ==========================================
# 3. DISTRICT CLIMATE DATA
# ==========================================

@router.get("/districts")
def district_climate(

    year: int = Query(
        default=2025,
        ge=2018,
        le=2025
    ),

    month: int = Query(
        default=9,
        ge=1,
        le=12
    )

):

    df = filter_master_data(
        year=year,
        month=month
    )

    columns = [

        "district_id",

        "district_name",

        "latitude",

        "longitude",

        "year",

        "month",

        "hotspot_count"

    ] + CLIMATE_COLUMNS

    return dataframe_to_records(
        df[columns]
    )


# ==========================================
# 4. CLIMATE CORRELATION
# ==========================================

@router.get("/correlation")
def climate_correlation(

    year: Optional[int] = Query(
        default=None,
        ge=2018,
        le=2025
    )

):

    df = filter_master_data(
        year=year
    )

    df = df[
        df["hotspot_archive_available"]
    ]

    columns = CLIMATE_COLUMNS + [
        "hotspot_count"
    ]

    correlation = df[columns].corr(
        method="spearman"
    )

    matrix = []

    for row in columns:

        for column in columns:

            value = correlation.loc[
                row,
                column
            ]

            matrix.append({

                "variable_x": row,

                "variable_y": column,

                "correlation": (
                    None
                    if value != value
                    else round(float(value), 4)
                )
            })

    return {

        "method": "Spearman",

        "year": year,

        "observations": len(df),

        "variables": columns,

        "matrix": matrix,

        "interpretation":
            "Descriptive association, not causation"
    }


# ==========================================
# 5. ENSO ANALYSIS
# ==========================================

@router.get("/enso")
def enso_analysis(

    year: Optional[int] = Query(
        default=None,
        ge=2018,
        le=2025
    )

):

    df = get_enso_data().copy()

    if year is not None:

        df = df[
            df["year"] == year
        ]

    return dataframe_to_records(df)
