
from pathlib import Path
import json
import time

import numpy as np
import pandas as pd
import joblib

from sklearn.metrics import (
    accuracy_score,
    balanced_accuracy_score,
    precision_score,
    recall_score,
    f1_score,
    fbeta_score,
    confusion_matrix,
    classification_report,
    average_precision_score,
    precision_recall_curve,
    roc_curve,
    roc_auc_score,
    log_loss
)

# ==========================================
# 1. PATH CONFIGURATION
# ==========================================

BASE_DIR = Path(__file__).resolve().parents[1]

DATA_DIR = BASE_DIR / "data/processed"

MODEL_DIR = BASE_DIR / "machine-learning/models"

EVAL_DIR = BASE_DIR / "machine-learning/evaluation"

EVAL_DIR.mkdir(parents=True, exist_ok=True)

TEST_FILE = DATA_DIR / "ml_test.parquet"

CLASS_IDS = [0, 1, 2]

CLASS_NAMES = ["Low", "Moderate", "High"]

CLASS_MAP = dict(zip(CLASS_IDS, CLASS_NAMES))

MODEL_NAMES = [
    "logistic_regression",
    "random_forest",
    "xgboost"
]


# ==========================================
# 2. JSON UTILITIES
# ==========================================

def load_json(path):

    with open(path, "r", encoding="utf-8") as file:

        return json.load(file)


def save_json(data, path):

    with open(path, "w", encoding="utf-8") as file:

        json.dump(
            data,
            file,
            indent=4,
            ensure_ascii=False,
            allow_nan=False
        )


# ==========================================
# 3. LOAD CONFIGURATION
# ==========================================

def load_configuration():

    feature_config = load_json(
        MODEL_DIR / "feature_config.json"
    )

    thresholds = load_json(
        MODEL_DIR / "class_thresholds.json"
    )

    best_config = load_json(
        MODEL_DIR / "best_model_config.json"
    )

    return (
        feature_config,
        thresholds,
        best_config
    )


# ==========================================
# 4. LOAD TEST DATASET
# ==========================================

def load_test_dataset(feature_columns):

    print("\nLoading unseen test dataset...")

    test = pd.read_parquet(TEST_FILE)

    test["target_date"] = pd.to_datetime(
        test["target_date"]
    )

    if not test["target_year"].eq(2025).all():

        raise ValueError(
            "Test dataset must contain 2025 only"
        )

    if not test["split"].eq("test").all():

        raise ValueError(
            "Invalid test split"
        )

    if test.duplicated(
        ["district_id", "target_date"]
    ).any():

        raise ValueError(
            "Duplicate test observations"
        )

    X_test = test[feature_columns].copy()

    y_test = test["target_class"].astype(int)

    if X_test.isna().any().any():

        raise ValueError(
            "Missing test features"
        )

    if not np.isfinite(
        X_test.to_numpy()
    ).all():

        raise ValueError(
            "Invalid test features"
        )

    if set(y_test.unique()) != set(CLASS_IDS):

        raise ValueError(
            "Incomplete test classes"
        )

    print("Test observations:", len(test))

    print("Model features:", X_test.shape[1])

    print("Test districts:", test["district_id"].nunique())

    print("\nActual class distribution:")

    print(
        y_test.value_counts()
        .sort_index()
        .rename(index=CLASS_MAP)
    )

    return test, X_test, y_test


# ==========================================
# 5. DECISION RULE
# ==========================================

def apply_decision_rule(
    probabilities,
    config
):

    decision_rule = config["decision_rule"]

    if decision_rule == "argmax":

        return np.argmax(
            probabilities,
            axis=1
        ).astype(int)

    if decision_rule != "high_threshold":

        raise ValueError(
            f"Unknown decision rule: {decision_rule}"
        )

    threshold = float(
        config["high_decision_threshold"]
    )

    predictions = np.argmax(
        probabilities[:, :2],
        axis=1
    )

    predictions[
        probabilities[:, 2] >= threshold
    ] = 2

    return predictions.astype(int)


# ==========================================
# 6. CALCULATE EVALUATION METRICS
# ==========================================

def calculate_metrics(
    y_true,
    y_pred,
    probabilities=None
):

    y_true = np.asarray(y_true)

    y_pred = np.asarray(y_pred)

    high_true = (y_true == 2).astype(int)

    high_pred = (y_pred == 2).astype(int)

    matrix = confusion_matrix(
        y_true,
        y_pred,
        labels=CLASS_IDS
    )

    metrics = {

        "accuracy": float(
            accuracy_score(y_true, y_pred)
        ),

        "balanced_accuracy": float(
            balanced_accuracy_score(
                y_true,
                y_pred
            )
        ),

        "macro_precision": float(
            precision_score(
                y_true,
                y_pred,
                average="macro",
                labels=CLASS_IDS,
                zero_division=0
            )
        ),

        "macro_recall": float(
            recall_score(
                y_true,
                y_pred,
                average="macro",
                labels=CLASS_IDS,
                zero_division=0
            )
        ),

        "macro_f1": float(
            f1_score(
                y_true,
                y_pred,
                average="macro",
                labels=CLASS_IDS,
                zero_division=0
            )
        ),

        "weighted_f1": float(
            f1_score(
                y_true,
                y_pred,
                average="weighted",
                zero_division=0
            )
        ),

        "high_precision": float(
            precision_score(
                high_true,
                high_pred,
                zero_division=0
            )
        ),

        "high_recall": float(
            recall_score(
                high_true,
                high_pred,
                zero_division=0
            )
        ),

        "high_f1": float(
            f1_score(
                high_true,
                high_pred,
                zero_division=0
            )
        ),

        "high_f2": float(
            fbeta_score(
                high_true,
                high_pred,
                beta=2,
                zero_division=0
            )
        ),

        "true_high": int(matrix[2, 2]),

        "missed_high": int(
            matrix[2, 0] + matrix[2, 1]
        ),

        "false_high_alerts": int(
            matrix[0, 2] + matrix[1, 2]
        ),

        "actual_high": int(
            high_true.sum()
        ),

        "predicted_high": int(
            high_pred.sum()
        ),

        "observations": int(len(y_true))
    }

    metrics["high_average_precision"] = None

    metrics["high_roc_auc"] = None

    metrics["multiclass_roc_auc"] = None

    metrics["log_loss"] = None

    if probabilities is not None:

        if len(np.unique(high_true)) == 2:

            metrics["high_average_precision"] = float(
                average_precision_score(
                    high_true,
                    probabilities[:, 2]
                )
            )

            metrics["high_roc_auc"] = float(
                roc_auc_score(
                    high_true,
                    probabilities[:, 2]
                )
            )

        if set(np.unique(y_true)) == set(CLASS_IDS):

            metrics["multiclass_roc_auc"] = float(
                roc_auc_score(
                    y_true,
                    probabilities,
                    multi_class="ovr",
                    average="macro",
                    labels=CLASS_IDS
                )
            )

        metrics["log_loss"] = float(
            log_loss(
                y_true,
                probabilities,
                labels=CLASS_IDS
            )
        )

    return metrics


# ==========================================
# 7. PRINT METRICS
# ==========================================

def print_metrics(metrics):

    metric_names = [
        "accuracy",
        "balanced_accuracy",
        "macro_precision",
        "macro_recall",
        "macro_f1",
        "weighted_f1",
        "high_precision",
        "high_recall",
        "high_f1",
        "high_f2",
        "high_average_precision",
        "high_roc_auc",
        "multiclass_roc_auc",
        "log_loss"
    ]

    print("\nTest metrics:")

    for name in metric_names:

        value = metrics.get(name)

        if value is None:

            print(f"{name:25}: N/A")

        else:

            print(f"{name:25}: {value:.4f}")

    print(
        "\nTrue High detections:",
        metrics["true_high"]
    )

    print(
        "Missed High cases:",
        metrics["missed_high"]
    )

    print(
        "False High alerts:",
        metrics["false_high_alerts"]
    )


# ==========================================
# 8. CONFUSION MATRIX AND REPORT
# ==========================================

def save_classification_outputs(
    model_name,
    y_true,
    y_pred
):

    matrix = confusion_matrix(
        y_true,
        y_pred,
        labels=CLASS_IDS
    )

    matrix_df = pd.DataFrame(
        matrix,
        index=CLASS_NAMES,
        columns=CLASS_NAMES
    )

    matrix_df.to_csv(
        EVAL_DIR
        / f"{model_name}_test_confusion_matrix.csv"
    )

    report = classification_report(
        y_true,
        y_pred,
        labels=CLASS_IDS,
        target_names=CLASS_NAMES,
        output_dict=True,
        zero_division=0
    )

    pd.DataFrame(report).transpose().to_csv(
        EVAL_DIR
        / f"{model_name}_test_report.csv"
    )

    save_json(
        {
            "labels": CLASS_NAMES,
            "matrix": matrix.tolist()
        },
        EVAL_DIR
        / f"{model_name}_test_confusion_matrix.json"
    )

    print("\nConfusion matrix:")

    print(matrix_df)

    return matrix, report


# ==========================================
# 9. SAVE PREDICTION DATA
# ==========================================

def save_predictions(
    model_name,
    test,
    y_pred,
    probabilities=None
):

    metadata_columns = [
        "district_id",
        "district_name",
        "target_date",
        "target_year",
        "target_month",
        "prediction_origin",
        "latest_feature_date",
        "target_hotspot_count",
        "target_class",
        "target_label",
        "latitude",
        "longitude"
    ]

    predictions = test[
        metadata_columns
    ].copy()

    predictions = predictions.rename(
        columns={
            "target_class": "actual_class",
            "target_label": "actual_label",
            "target_hotspot_count":
                "actual_hotspot_count"
        }
    )

    predictions["predicted_class"] = y_pred

    predictions["predicted_label"] = (
        predictions["predicted_class"]
        .map(CLASS_MAP)
    )

    predictions["correct_prediction"] = (
        predictions["actual_class"]
        == predictions["predicted_class"]
    )

    predictions["missed_high"] = (
        (predictions["actual_class"] == 2)
        &
        (predictions["predicted_class"] != 2)
    )

    predictions["false_high_alert"] = (
        (predictions["actual_class"] != 2)
        &
        (predictions["predicted_class"] == 2)
    )

    predictions["model_name"] = model_name

    if probabilities is not None:

        predictions["probability_low"] = (
            probabilities[:, 0]
        )

        predictions["probability_moderate"] = (
            probabilities[:, 1]
        )

        predictions["probability_high"] = (
            probabilities[:, 2]
        )

    predictions.to_csv(
        EVAL_DIR
        / f"{model_name}_test_predictions.csv",
        index=False
    )

    predictions.to_parquet(
        EVAL_DIR
        / f"{model_name}_test_predictions.parquet",
        index=False
    )

    return predictions


# ==========================================
# 10. ROC AND PRECISION-RECALL CURVES
# ==========================================

def save_probability_curves(
    model_name,
    y_true,
    probabilities
):

    high_true = (
        np.asarray(y_true) == 2
    ).astype(int)

    high_scores = probabilities[:, 2]

    # ROC curve

    fpr, tpr, roc_thresholds = roc_curve(
        high_true,
        high_scores
    )

    roc_df = pd.DataFrame({

        "false_positive_rate": fpr,

        "true_positive_rate": tpr,

        "threshold": roc_thresholds
    })

    roc_df["threshold"] = (
        roc_df["threshold"]
        .replace([np.inf, -np.inf], np.nan)
    )

    roc_df.to_csv(
        EVAL_DIR
        / f"{model_name}_roc_curve.csv",
        index=False
    )

    # Precision-recall curve

    precision, recall, pr_thresholds = (
        precision_recall_curve(
            high_true,
            high_scores
        )
    )

    pr_df = pd.DataFrame({

        "precision": precision,

        "recall": recall,

        "threshold": np.append(
            pr_thresholds,
            np.nan
        )
    })

    pr_df.to_csv(
        EVAL_DIR
        / f"{model_name}_pr_curve.csv",
        index=False
    )

    print("ROC and PR curve data saved.")


# ==========================================
# 11. PERSISTENCE BASELINE
# ==========================================

def evaluate_baseline(
    test,
    X_test,
    y_test,
    thresholds
):

    print("\n" + "=" * 60)

    print("TESTING: PERSISTENCE BASELINE")

    print("=" * 60)

    historical = X_test[
        "hotspot_count_lag_2"
    ]

    predictions = np.select(
        [
            historical <= thresholds["low_threshold"],

            historical <= thresholds["high_threshold"]
        ],
        [0, 1],
        default=2
    ).astype(int)

    metrics = calculate_metrics(
        y_test,
        predictions
    )

    metrics["model"] = "persistence_baseline"

    metrics["decision_rule"] = "historical_class"

    metrics["decision_threshold"] = None

    print_metrics(metrics)

    save_classification_outputs(
        "persistence_baseline",
        y_test,
        predictions
    )

    save_predictions(
        "persistence_baseline",
        test,
        predictions
    )

    return metrics


# ==========================================
# 12. EVALUATE TRAINED MODEL
# ==========================================

def evaluate_model(
    model_name,
    test,
    X_test,
    y_test,
    feature_columns
):

    print("\n" + "=" * 60)

    print("TESTING:", model_name.upper())

    print("=" * 60)

    config = load_json(
        MODEL_DIR
        / f"{model_name}_config.json"
    )

    model = joblib.load(
        MODEL_DIR
        / f"{model_name}.joblib"
    )

    if config["feature_columns"] != feature_columns:

        raise ValueError(
            "Model feature configuration mismatch"
        )

    if list(model.classes_) != CLASS_IDS:

        raise ValueError(
            "Unexpected model class order"
        )

    start = time.perf_counter()

    probabilities = model.predict_proba(
        X_test
    )

    if probabilities.shape != (len(test), 3):

        raise ValueError(
            "Unexpected probability dimensions"
        )

    if not np.isfinite(probabilities).all():

        raise ValueError(
            "Invalid model scores"
        )

    if not np.allclose(
        probabilities.sum(axis=1),
        1.0,
        atol=1e-5
    ):

        raise ValueError(
            "Invalid probability totals"
        )

    predictions = apply_decision_rule(
        probabilities,
        config
    )

    inference_seconds = (
        time.perf_counter() - start
    )

    metrics = calculate_metrics(
        y_test,
        predictions,
        probabilities
    )

    metrics["model"] = model_name

    metrics["decision_rule"] = (
        config["decision_rule"]
    )

    metrics["decision_threshold"] = (
        config["high_decision_threshold"]
    )

    metrics["inference_seconds"] = round(
        inference_seconds,
        4
    )

    print_metrics(metrics)

    matrix, report = (
        save_classification_outputs(
            model_name,
            y_test,
            predictions
        )
    )

    prediction_df = save_predictions(
        model_name,
        test,
        predictions,
        probabilities
    )

    save_probability_curves(
        model_name,
        y_test,
        probabilities
    )

    return (
        metrics,
        prediction_df,
        matrix,
        report
    )


# ==========================================
# 13. MONTHLY PERFORMANCE
# ==========================================

def calculate_monthly_performance(
    predictions
):

    records = []

    for date, group in predictions.groupby(
        "target_date"
    ):

        probabilities = group[
            [
                "probability_low",
                "probability_moderate",
                "probability_high"
            ]
        ].to_numpy()

        metrics = calculate_metrics(

            group["actual_class"],

            group["predicted_class"],

            probabilities
        )

        metrics["year_month"] = (
            pd.Timestamp(date).strftime("%Y-%m")
        )

        metrics["month"] = int(
            pd.Timestamp(date).month
        )

        records.append(metrics)

    monthly = pd.DataFrame(records)

    monthly = monthly.sort_values("month")

    monthly.to_csv(
        EVAL_DIR / "best_model_monthly_performance.csv",
        index=False
    )

    print("\nMONTHLY PERFORMANCE:")

    print(
        monthly[
            [
                "year_month",
                "accuracy",
                "macro_f1",
                "high_recall",
                "high_f2",
                "actual_high",
                "predicted_high",
                "missed_high",
                "false_high_alerts"
            ]
        ].round(4).to_string(index=False)
    )

    return monthly


# ==========================================
# 14. DISTRICT PERFORMANCE
# ==========================================

def calculate_district_performance(
    predictions
):

    district_summary = (
        predictions.groupby(
            [
                "district_id",
                "district_name"
            ],
            as_index=False
        )
        .agg(

            latitude=("latitude", "first"),

            longitude=("longitude", "first"),

            observations=("actual_class", "size"),

            actual_hotspots=(
                "actual_hotspot_count",
                "sum"
            ),

            actual_high_months=(
                "actual_class",
                lambda x: (x == 2).sum()
            ),

            predicted_high_months=(
                "predicted_class",
                lambda x: (x == 2).sum()
            ),

            correct_predictions=(
                "correct_prediction",
                "sum"
            ),

            missed_high=(
                "missed_high",
                "sum"
            ),

            false_high_alerts=(
                "false_high_alert",
                "sum"
            ),

            mean_high_score=(
                "probability_high",
                "mean"
            )
        )
    )

    district_summary["accuracy"] = (
        district_summary["correct_predictions"]
        /
        district_summary["observations"]
    )

    district_summary = (
        district_summary.sort_values(
            [
                "actual_high_months",
                "actual_hotspots"
            ],
            ascending=False
        )
    )

    district_summary.to_csv(
        EVAL_DIR / "best_model_district_performance.csv",
        index=False
    )

    print("\nTOP 10 HISTORICAL HIGH ACTIVITY DISTRICTS:")

    print(
        district_summary[
            [
                "district_name",
                "actual_hotspots",
                "actual_high_months",
                "predicted_high_months",
                "missed_high"
            ]
        ].head(10).to_string(index=False)
    )

    return district_summary


# ==========================================
# 15. MODEL COMPARISON
# ==========================================

def save_model_comparison(results):

    comparison = pd.DataFrame(results)

    comparison = comparison.sort_values(
        "high_f2",
        ascending=False
    )

    comparison.to_csv(
        EVAL_DIR / "test_model_comparison.csv",
        index=False
    )

    print("\n" + "=" * 60)

    print("FINAL TEST MODEL COMPARISON")

    print("=" * 60)

    columns = [
        "model",
        "accuracy",
        "macro_f1",
        "high_precision",
        "high_recall",
        "high_f2",
        "high_average_precision",
        "high_roc_auc",
        "missed_high",
        "false_high_alerts"
    ]

    print(
        comparison[columns]
        .round(4)
        .to_string(index=False)
    )

    return comparison


# ==========================================
# 16. SAVE DASHBOARD EVALUATION SUMMARY
# ==========================================

def save_dashboard_summary(
    best_config,
    best_metrics,
    baseline_metrics,
    matrix,
    report,
    monthly,
    district_summary,
    results,
    thresholds
):

    validation_metrics = (
        best_config["validation_metrics"]
    )

    missed_baseline = (
        baseline_metrics["missed_high"]
    )

    missed_model = (
        best_metrics["missed_high"]
    )

    reduction = None

    if missed_baseline > 0:

        reduction = (
            (missed_baseline - missed_model)
            / missed_baseline
            * 100
        )

    summary = {

        "project": "IgnisGuard AI",

        "evaluation_type":
            "Historical out-of-time test",

        "selected_model":
            best_config["model_name"],

        "model_selection_period":
            "2024",

        "training_period":
            "2019-2023",

        "testing_period":
            "2025",

        "feature_count":
            best_config["feature_count"],

        "test_observations":
            best_metrics["observations"],

        "district_features":
            int(len(district_summary)),

        "decision_rule":
            best_config["decision_rule"],

        "decision_threshold":
            best_config["high_decision_threshold"],

        "activity_thresholds": thresholds,

        "validation_metrics":
            validation_metrics,

        "test_metrics":
            best_metrics,

        "baseline_metrics":
            baseline_metrics,

        "model_comparison":
            results,

        "confusion_matrix": {

            "labels": CLASS_NAMES,

            "matrix": matrix.tolist()
        },

        "classification_report":
            report,

        "baseline_comparison": {

            "high_f2_improvement_percentage_points":
                round(
                    (
                        best_metrics["high_f2"]
                        -
                        baseline_metrics["high_f2"]
                    ) * 100,
                    4
                ),

            "missed_high_reduction_percentage":
                reduction,

            "beats_baseline_on_high_f2":
                bool(
                    best_metrics["high_f2"]
                    >
                    baseline_metrics["high_f2"]
                )
        },

        "monthly_performance":
            json.loads(
                monthly.to_json(
                    orient="records"
                )
            ),

        "limitations": [

            "Hotspots are satellite detections, "
            "not confirmed wildfire incidents.",

            "Activity classes are based on "
            "training-data percentiles.",

            "Model scores are not calibrated "
            "wildfire occurrence probabilities.",

            "Test predictions are retrospective "
            "and are not live forecasts.",

            "Historical data availability and "
            "publication delays require verification.",

            "Population and ENSO are excluded "
            "from the prediction model."
        ]
    }

    save_json(
        summary,
        EVAL_DIR / "model_evaluation_summary.json"
    )

    return summary


# ==========================================
# 17. FINAL VALIDATION
# ==========================================

def validate_evaluation(
    predictions,
    matrix,
    monthly,
    district_summary,
    best_metrics
):

    checks = {

        "test_rows_complete":
            len(predictions) == 6228,

        "unique_district_month":
            not predictions.duplicated(
                ["district_id", "target_date"]
            ).any(),

        "district_features_complete":
            predictions["district_id"].nunique()
            == 519,

        "all_test_months_available":
            predictions["target_month"].nunique()
            == 12,

        "confusion_matrix_total":
            matrix.sum() == len(predictions),

        "valid_prediction_classes":
            predictions["predicted_class"]
            .isin(CLASS_IDS).all(),

        "probability_scores_complete":
            predictions[
                [
                    "probability_low",
                    "probability_moderate",
                    "probability_high"
                ]
            ].notna().all().all(),

        "monthly_summary_complete":
            len(monthly) == 12,

        "district_summary_complete":
            len(district_summary) == 519,

        "high_detection_consistency":
            (
                best_metrics["true_high"]
                +
                best_metrics["missed_high"]
            )
            ==
            best_metrics["actual_high"]
    }

    audit = pd.DataFrame([
        {
            "check": name,
            "passed": bool(result)
        }
        for name, result in checks.items()
    ])

    audit.to_csv(
        EVAL_DIR / "test_evaluation_audit.csv",
        index=False
    )

    print("\n--- FINAL EVALUATION VALIDATION ---")

    for _, row in audit.iterrows():

        status = (
            "PASS"
            if row["passed"]
            else "FAIL"
        )

        print(
            f"[{status}] {row['check']}"
        )

    if not audit["passed"].all():

        raise ValueError(
            "Final evaluation validation failed"
        )

    return audit


# ==========================================
# 18. MAIN PROGRAM
# ==========================================

def main():

    start = time.perf_counter()

    print("=" * 60)

    print("IGNISGUARD AI - FINAL MODEL EVALUATION")

    print("=" * 60)

    (
        feature_config,
        thresholds,
        best_config
    ) = load_configuration()

    feature_columns = (
        feature_config["feature_columns"]
    )

    selected_model = (
        best_config["model_name"]
    )

    print(
        "Previously selected model:",
        selected_model
    )

    print(
        "Frozen decision threshold:",
        best_config["high_decision_threshold"]
    )

    print(
        "Evaluation period: 2025"
    )

    print(
        "No retraining or threshold optimization"
    )

    test, X_test, y_test = load_test_dataset(
        feature_columns
    )

    results = []

    baseline_metrics = evaluate_baseline(
        test,
        X_test,
        y_test,
        thresholds
    )

    results.append(baseline_metrics)

    best_metrics = None

    best_predictions = None

    best_matrix = None

    best_report = None

    for model_name in MODEL_NAMES:

        (
            metrics,
            predictions,
            matrix,
            report
        ) = evaluate_model(
            model_name,
            test,
            X_test,
            y_test,
            feature_columns
        )

        results.append(metrics)

        # Model terpilih tetap mengikuti
        # hasil validation 2024.

        if model_name == selected_model:

            best_metrics = metrics

            best_predictions = predictions

            best_matrix = matrix

            best_report = report

    if best_predictions is None:

        raise ValueError(
            "Selected model not found"
        )

    comparison = save_model_comparison(
        results
    )

    best_predictions.to_csv(
        EVAL_DIR / "best_model_test_predictions.csv",
        index=False
    )

    best_predictions.to_parquet(
        EVAL_DIR / "best_model_test_predictions.parquet",
        index=False
    )

    monthly = calculate_monthly_performance(
        best_predictions
    )

    district_summary = (
        calculate_district_performance(
            best_predictions
        )
    )

    audit = validate_evaluation(
        best_predictions,
        best_matrix,
        monthly,
        district_summary,
        best_metrics
    )

    summary = save_dashboard_summary(
        best_config,
        best_metrics,
        baseline_metrics,
        best_matrix,
        best_report,
        monthly,
        district_summary,
        results,
        thresholds
    )

    # Simpan hasil evaluasi final
    # tanpa mengubah model dan threshold.

    best_config["test_metrics"] = best_metrics

    best_config["deployment_status"] = (
        "Historical test evaluated; "
        "research prototype only"
    )

    save_json(
        best_config,
        MODEL_DIR / "best_model_config.json"
    )

    print("\n" + "=" * 60)

    print("FINAL IGNISGUARD AI REPORT")

    print("=" * 60)

    print("Selected model:", selected_model)

    print(
        "Test observations:",
        len(best_predictions)
    )

    print(
        "Accuracy:",
        f"{best_metrics['accuracy'] * 100:.2f}%"
    )

    print(
        "Macro F1:",
        f"{best_metrics['macro_f1'] * 100:.2f}%"
    )

    print(
        "High Recall:",
        f"{best_metrics['high_recall'] * 100:.2f}%"
    )

    print(
        "High Precision:",
        f"{best_metrics['high_precision'] * 100:.2f}%"
    )

    print(
        "High F2:",
        f"{best_metrics['high_f2'] * 100:.2f}%"
    )

    print(
        "High Average Precision:",
        f"{best_metrics['high_average_precision'] * 100:.2f}%"
    )

    print(
        "High ROC AUC:",
        f"{best_metrics['high_roc_auc']:.4f}"
    )

    print(
        "Missed High cases:",
        best_metrics["missed_high"]
    )

    print(
        "False High alerts:",
        best_metrics["false_high_alerts"]
    )

    print(
        "Beats persistence baseline:",
        summary["baseline_comparison"][
            "beats_baseline_on_high_f2"
        ]
    )

    print(
        "Passed validation checks:",
        int(audit["passed"].sum()),
        "/",
        len(audit)
    )

    print(
        "Execution time:",
        round(time.perf_counter() - start, 2),
        "seconds"
    )

    print("\nOutput directory:", EVAL_DIR)

    print("\nALL EVALUATION CHECKS PASSED")

    print("MACHINE LEARNING PIPELINE COMPLETED")

    print("READY FOR DASHBOARD INTEGRATION")


if __name__ == "__main__":

    main()
