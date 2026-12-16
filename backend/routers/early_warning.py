
from typing import Literal, Optional

from fastapi import APIRouter, Query

from backend.services.data_service import (
    filter_prediction_data,
    dataframe_to_records
)


router = APIRouter(
    prefix="/api/early-warning",
    tags=["Early Warning"]
)


@router.get("/summary")
def early_warning_summary(
    month: int = Query(
        default=9,
        ge=1,
        le=12
    )
):

    df = filter_prediction_data(
        month=month
    )

    distribution = (
        df["predicted_label"]
        .value_counts()
        .to_dict()
    )

    return {

        "year": 2025,

        "month": month,

        "mode": "Historical evaluation",

        "model": "XGBoost",

        "decision_threshold": 0.30,

        "total_districts": len(df),

        "low": int(
            distribution.get("Low", 0)
        ),

        "moderate": int(
            distribution.get("Moderate", 0)
        ),

        "high": int(
            distribution.get("High", 0)
        ),

        "actual_high": int(
            (df["actual_class"] == 2).sum()
        ),

        "missed_high": int(
            df["missed_high"].sum()
        ),

        "false_high_alerts": int(
            df["false_high_alert"].sum()
        )
    }


@router.get("/predictions")
def predictions(

    month: int = Query(
        default=9,
        ge=1,
        le=12
    ),

    activity_class: Optional[
        Literal["Low", "Moderate", "High"]
    ] = None,

    district_id: Optional[str] = None

):

    df = filter_prediction_data(
        month=month,
        district_id=district_id,
        activity_class=activity_class
    )

    df = df.sort_values(
        "probability_high",
        ascending=False
    )

    return dataframe_to_records(df)


@router.get("/priority-districts")
def priority_districts(

    month: int = Query(
        default=9,
        ge=1,
        le=12
    ),

    limit: int = Query(
        default=20,
        ge=1,
        le=519
    )

):

    df = filter_prediction_data(
        month=month,
        activity_class="High"
    )

    df = df.sort_values(
        "probability_high",
        ascending=False
    ).head(limit)

    return dataframe_to_records(df)
