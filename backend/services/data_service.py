
from pathlib import Path
from functools import lru_cache

import json
import pandas as pd


BASE_DIR = Path(__file__).resolve().parents[2]

DATA_DIR = BASE_DIR / "data" / "processed"

RAW_DIR = BASE_DIR / "data" / "raw"

ML_DIR = BASE_DIR / "machine-learning"

MODEL_DIR = ML_DIR / "models"

EVAL_DIR = ML_DIR / "evaluation"


# =====================================
# DATASET LOADER
# =====================================

@lru_cache(maxsize=1)
def get_master_data():

    df = pd.read_parquet(
        DATA_DIR / "ignisguard_master_dataset.parquet"
    )

    df["date"] = pd.to_datetime(df["date"])

    return df


@lru_cache(maxsize=1)
def get_prediction_data():

    df = pd.read_parquet(
        EVAL_DIR / "best_model_test_predictions.parquet"
    )

    df["target_date"] = pd.to_datetime(
        df["target_date"]
    )

    return df


@lru_cache(maxsize=1)
def get_population_data():

    return pd.read_csv(
        DATA_DIR / "population_bps_2025.csv"
    )


@lru_cache(maxsize=1)
def get_enso_data():

    return pd.read_csv(
        DATA_DIR / "enso_monthly_2018_2025.csv"
    )


@lru_cache(maxsize=1)
def get_evaluation_summary():

    with open(
        EVAL_DIR / "model_evaluation_summary.json",
        "r",
        encoding="utf-8"
    ) as file:

        return json.load(file)


@lru_cache(maxsize=1)
def get_boundaries():

    file_path = (
        DATA_DIR
        / "indonesia_boundaries_optimized.geojson"
    )

    if not file_path.exists():
        raise FileNotFoundError(
            f"Optimized GeoJSON not found: {file_path}"
        )

    with open(
        file_path,
        "r",
        encoding="utf-8"
    ) as file:

        return json.load(file)


@lru_cache(maxsize=1)
def get_feature_importance():

    return pd.read_csv(
        EVAL_DIR / "xgboost_feature_importance.csv"
    )


@lru_cache(maxsize=1)
def get_roc_curve():

    return pd.read_csv(
        EVAL_DIR / "xgboost_roc_curve.csv"
    )


@lru_cache(maxsize=1)
def get_pr_curve():

    return pd.read_csv(
        EVAL_DIR / "xgboost_pr_curve.csv"
    )


# =====================================
# JSON CONVERSION
# =====================================

def dataframe_to_records(df):

    return json.loads(
        df.to_json(
            orient="records",
            date_format="iso"
        )
    )


# =====================================
# FILTER DATA
# =====================================

def filter_master_data(
    year=None,
    month=None,
    district_id=None
):

    df = get_master_data()

    if year is not None:

        df = df[df["year"] == year]

    if month is not None:

        df = df[df["month"] == month]

    if district_id is not None:

        df = df[
            df["district_id"] == district_id
        ]

    return df.copy()


def filter_prediction_data(
    month=None,
    district_id=None,
    activity_class=None
):

    df = get_prediction_data()

    if month is not None:

        df = df[
            df["target_month"] == month
        ]

    if district_id is not None:

        df = df[
            df["district_id"] == district_id
        ]

    if activity_class is not None:

        df = df[
            df["predicted_label"] == activity_class
        ]

    return df.copy()
