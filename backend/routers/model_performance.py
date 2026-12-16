
from fastapi import APIRouter, Query

from backend.services.data_service import (
    get_evaluation_summary,
    get_feature_importance,
    get_roc_curve,
    get_pr_curve,
    dataframe_to_records
)


router = APIRouter(
    prefix="/api/model",
    tags=["Model Performance"]
)


@router.get("/summary")
def model_summary():

    return get_evaluation_summary()


@router.get("/comparison")
def model_comparison():

    summary = get_evaluation_summary()

    return summary["model_comparison"]


@router.get("/confusion-matrix")
def confusion_matrix():

    summary = get_evaluation_summary()

    return summary["confusion_matrix"]


@router.get("/classification-report")
def classification_report():

    summary = get_evaluation_summary()

    return summary["classification_report"]


@router.get("/monthly-performance")
def monthly_performance():

    summary = get_evaluation_summary()

    return summary["monthly_performance"]


@router.get("/feature-importance")
def feature_importance(
    limit: int = Query(
        default=15,
        ge=1,
        le=79
    )
):

    df = get_feature_importance()

    return dataframe_to_records(
        df.head(limit)
    )


@router.get("/roc-curve")
def roc_curve():

    return dataframe_to_records(
        get_roc_curve()
    )


@router.get("/pr-curve")
def precision_recall_curve():

    return dataframe_to_records(
        get_pr_curve()
    )
