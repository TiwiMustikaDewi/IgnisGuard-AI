
from fastapi import APIRouter, Query

from backend.services.data_service import (
    get_master_data,
    get_evaluation_summary,
    filter_master_data,
    dataframe_to_records
)


router = APIRouter(
    prefix="/api/overview",
    tags=["Overview"]
)


@router.get("/summary")
def overview_summary(
    year: int = Query(
        default=2025,
        ge=2018,
        le=2025
    )
):

    df = filter_master_data(year=year)

    available = df[
        df["hotspot_archive_available"]
    ]

    evaluation = get_evaluation_summary()

    metrics = evaluation["test_metrics"]

    return {

        "year": year,

        "total_hotspots": int(
            available["hotspot_count"].sum()
        ),

        "high_confidence_hotspots": int(
            available["high_confidence_count"].sum()
        ),

        "district_features": int(
            df["district_id"].nunique()
        ),

        "districts_with_detections": int(
            available.loc[
                available["hotspot_count"] > 0,
                "district_id"
            ].nunique()
        ),

        "available_months": int(
            available["month"].nunique()
        ),

        "mean_temperature": round(
            float(df["T2M"].mean()), 2
        ),

        "mean_humidity": round(
            float(df["RH2M"].mean()), 2
        ),

        "mean_monthly_rainfall": round(
            float(
                df["rainfall_monthly_mm"].mean()
            ), 2
        ),

        "model_accuracy": metrics["accuracy"],

        "model_high_recall": metrics["high_recall"],

        "model_high_f2": metrics["high_f2"],

        "model_roc_auc": metrics["high_roc_auc"],

        "model_evaluation_year": 2025,

        "selected_model": evaluation[
            "selected_model"
        ]
    }


@router.get("/yearly-trend")
def yearly_trend():

    df = get_master_data()

    df = df[
        df["hotspot_archive_available"]
    ]

    result = (
        df.groupby("year", as_index=False)
        .agg(
            hotspot_count=("hotspot_count", "sum"),
            high_confidence_count=(
                "high_confidence_count", "sum"
            ),
            mean_temperature=("T2M", "mean"),
            mean_humidity=("RH2M", "mean"),
            mean_monthly_rainfall=(
                "rainfall_monthly_mm", "mean"
            ),
            available_months=("month", "nunique")
        )
    )

    return dataframe_to_records(result)


@router.get("/monthly-trend")
def monthly_trend(
    year: int = Query(
        default=2025,
        ge=2018,
        le=2025
    )
):

    df = filter_master_data(year=year)

    result = (
        df.groupby("month", as_index=False)
        .agg(
            hotspot_count=(
                "hotspot_count",
                lambda x: x.sum(min_count=1)
            ),
            mean_temperature=("T2M", "mean"),
            mean_humidity=("RH2M", "mean"),
            mean_monthly_rainfall=(
                "rainfall_monthly_mm", "mean"
            ),
            archive_available=(
                "hotspot_archive_available", "all"
            )
        )
    )

    return dataframe_to_records(result)


@router.get("/top-districts")
def top_districts(
    year: int = Query(
        default=2025,
        ge=2018,
        le=2025
    ),
    limit: int = Query(
        default=10,
        ge=1,
        le=100
    )
):

    df = filter_master_data(year=year)

    df = df[
        df["hotspot_archive_available"]
    ]

    result = (
        df.groupby(
            ["district_id", "district_name"],
            as_index=False
        )
        .agg(
            hotspot_count=("hotspot_count", "sum"),
            high_confidence_count=(
                "high_confidence_count", "sum"
            ),
            latitude=("latitude", "first"),
            longitude=("longitude", "first")
        )
        .sort_values(
            "hotspot_count",
            ascending=False
        )
        .head(limit)
    )

    return dataframe_to_records(result)
