
from pathlib import Path
import json
import time
import warnings

import numpy as np
import pandas as pd
import joblib

from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.linear_model import LogisticRegression
from sklearn.ensemble import RandomForestClassifier

from sklearn.metrics import (
    accuracy_score,
    balanced_accuracy_score,
    precision_score,
    recall_score,
    f1_score,
    fbeta_score,
    average_precision_score,
    confusion_matrix,
    classification_report
)

from sklearn.utils.class_weight import (
    compute_sample_weight
)

from xgboost import XGBClassifier

warnings.filterwarnings(
    "ignore",
    category=FutureWarning
)

# ==========================================
# 1. KONFIGURASI PATH
# ==========================================

BASE_DIR = Path(__file__).resolve().parents[1]

DATA_DIR = BASE_DIR / "data/processed"

MODEL_DIR = (
    BASE_DIR / "machine-learning/models"
)

EVALUATION_DIR = (
    BASE_DIR / "machine-learning/evaluation"
)

MODEL_DIR.mkdir(
    parents=True,
    exist_ok=True
)

EVALUATION_DIR.mkdir(
    parents=True,
    exist_ok=True
)

TRAIN_FILE = DATA_DIR / "ml_train.parquet"

VALIDATION_FILE = (
    DATA_DIR / "ml_validation.parquet"
)

FEATURE_CONFIG_FILE = (
    MODEL_DIR / "feature_config.json"
)

THRESHOLD_FILE = (
    MODEL_DIR / "class_thresholds.json"
)

RANDOM_STATE = 42

CLASS_NAMES = [
    "Low",
    "Moderate",
    "High"
]

CLASS_IDS = [0, 1, 2]

# Membatasi penggunaan CPU
# agar laptop tidak terlalu terbebani.

N_JOBS = 2

# ==========================================
# 2. MEMBACA KONFIGURASI
# ==========================================

def load_config():

    with open(
        FEATURE_CONFIG_FILE,
        "r",
        encoding="utf-8"
    ) as file:

        feature_config = json.load(file)

    with open(
        THRESHOLD_FILE,
        "r",
        encoding="utf-8"
    ) as file:

        class_thresholds = json.load(file)

    return feature_config, class_thresholds


# ==========================================
# 3. MEMBACA DATASET
# ==========================================

def load_datasets():

    print("\nLoading training datasets...")

    train = pd.read_parquet(
        TRAIN_FILE
    )

    validation = pd.read_parquet(
        VALIDATION_FILE
    )

    print("Training rows:", len(train))

    print(
        "Validation rows:",
        len(validation)
    )

    print(
        "\nTest dataset reserved "
        "for final evaluation."
    )

    return train, validation


# ==========================================
# 4. MENYIAPKAN FITUR DAN TARGET
# ==========================================

def prepare_datasets(
    train,
    validation,
    feature_columns
):

    X_train = train[
        feature_columns
    ].copy()

    y_train = train[
        "target_class"
    ].astype(int)

    X_validation = validation[
        feature_columns
    ].copy()

    y_validation = validation[
        "target_class"
    ].astype(int)

    if X_train.isna().any().any():

        raise ValueError(
            "Missing training features"
        )

    if X_validation.isna().any().any():

        raise ValueError(
            "Missing validation features"
        )

    if not np.isfinite(
        X_train.to_numpy()
    ).all():

        raise ValueError(
            "Invalid training features"
        )

    if not np.isfinite(
        X_validation.to_numpy()
    ).all():

        raise ValueError(
            "Invalid validation features"
        )

    if set(y_train.unique()) != {0, 1, 2}:

        raise ValueError(
            "Training classes incomplete"
        )

    if set(y_validation.unique()) != {0, 1, 2}:

        raise ValueError(
            "Validation classes incomplete"
        )

    if (
        pd.to_datetime(train["target_date"]).max()
        >=
        pd.to_datetime(
            validation["target_date"]
        ).min()
    ):

        raise ValueError(
            "Invalid chronological split"
        )

    print("\nDataset dimensions:")

    print(
        "X_train:",
        X_train.shape
    )

    print(
        "X_validation:",
        X_validation.shape
    )

    print("\nTraining class distribution:")

    print(
        y_train.value_counts().sort_index()
    )

    return (
        X_train,
        y_train,
        X_validation,
        y_validation
    )


# ==========================================
# 5. FUNGSI EVALUASI
# ==========================================

def calculate_metrics(
    y_true,
    y_pred,
    probabilities=None
):

    y_true = np.asarray(y_true)

    y_pred = np.asarray(y_pred)

    high_true = (
        y_true == 2
    ).astype(int)

    high_pred = (
        y_pred == 2
    ).astype(int)

    metrics = {

        "accuracy": float(
            accuracy_score(
                y_true,
                y_pred
            )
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
                zero_division=0
            )
        ),

        "macro_recall": float(
            recall_score(
                y_true,
                y_pred,
                average="macro",
                zero_division=0
            )
        ),

        "macro_f1": float(
            f1_score(
                y_true,
                y_pred,
                average="macro",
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
        )
    }

    matrix = confusion_matrix(
        y_true,
        y_pred,
        labels=CLASS_IDS
    )

    metrics["missed_high"] = int(
        matrix[2, 0]
        + matrix[2, 1]
    )

    metrics["false_high_alerts"] = int(
        matrix[0, 2]
        + matrix[1, 2]
    )

    if probabilities is not None:

        metrics["high_average_precision"] = float(
            average_precision_score(
                high_true,
                probabilities[:, 2]
            )
        )

    else:

        metrics["high_average_precision"] = None

    return metrics


# ==========================================
# 6. MENYIMPAN HASIL EVALUASI
# ==========================================

def save_validation_results(
    model_name,
    y_true,
    y_pred,
    probabilities=None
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
        EVALUATION_DIR
        / f"{model_name}_validation_confusion_matrix.csv"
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
        EVALUATION_DIR
        / f"{model_name}_validation_report.csv"
    )

    predictions = pd.DataFrame({

        "actual_class": np.asarray(
            y_true
        ),

        "predicted_class": np.asarray(
            y_pred
        )
    })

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
        EVALUATION_DIR
        / f"{model_name}_validation_predictions.csv",
        index=False
    )


# ==========================================
# 7. PERSISTENCE BASELINE
# ==========================================

def evaluate_baseline(
    X_validation,
    y_validation,
    thresholds
):

    print("\n" + "=" * 60)
    print("PERSISTENCE BASELINE")
    print("=" * 60)

    start = time.perf_counter()

    historical_hotspots = (
        X_validation["hotspot_count_lag_2"]
    )

    low_threshold = thresholds[
        "low_threshold"
    ]

    high_threshold = thresholds[
        "high_threshold"
    ]

    predictions = np.select(
        [
            historical_hotspots <= low_threshold,

            historical_hotspots <= high_threshold
        ],
        [0, 1],
        default=2
    ).astype(int)

    metrics = calculate_metrics(
        y_validation,
        predictions
    )

    metrics["model"] = (
        "persistence_baseline"
    )

    metrics["training_seconds"] = 0.0

    metrics["evaluation_seconds"] = round(
        time.perf_counter() - start,
        4
    )

    metrics["decision_threshold"] = None

    save_validation_results(
        "persistence_baseline",
        y_validation,
        predictions
    )

    print_metrics(metrics)

    return metrics


# ==========================================
# 8. MEMBUAT MODEL
# ==========================================

def build_models():

    logistic_regression = Pipeline([

        (
            "scaler",
            StandardScaler()
        ),

        (
            "classifier",

            LogisticRegression(
                class_weight="balanced",
                max_iter=1500,
                random_state=RANDOM_STATE
            )
        )
    ])

    random_forest = RandomForestClassifier(

        n_estimators=150,

        max_depth=16,

        min_samples_split=8,

        min_samples_leaf=3,

        max_features="sqrt",

        class_weight="balanced_subsample",

        random_state=RANDOM_STATE,

        n_jobs=N_JOBS
    )

    xgboost = XGBClassifier(

        objective="multi:softprob",

        num_class=3,

        n_estimators=250,

        max_depth=5,

        learning_rate=0.05,

        subsample=0.85,

        colsample_bytree=0.85,

        min_child_weight=3,

        reg_lambda=2.0,

        eval_metric="mlogloss",

        tree_method="hist",

        random_state=RANDOM_STATE,

        n_jobs=N_JOBS,

        verbosity=0
    )

    return {

        "logistic_regression":
            logistic_regression,

        "random_forest":
            random_forest,

        "xgboost":
            xgboost
    }


# ==========================================
# 9. DECISION THRESHOLD
# ==========================================

def apply_high_threshold(
    probabilities,
    threshold
):

    # Jika skor kelas High mencapai threshold,
    # hasil klasifikasi menjadi High.
    #
    # Jika tidak, pilih Low atau Moderate
    # berdasarkan probabilitas terbesar.

    predictions = np.argmax(
        probabilities[:, :2],
        axis=1
    )

    predictions[
        probabilities[:, 2] >= threshold
    ] = 2

    return predictions.astype(int)


# ==========================================
# 10. OPTIMASI THRESHOLD
# ==========================================

def optimize_threshold(
    y_validation,
    probabilities,
    model_name
):

    print(
        "\nOptimizing High decision threshold..."
    )

    results = []

    thresholds = np.arange(
        0.10,
        0.91,
        0.05
    )

    # Argmax standar sebagai kandidat awal.

    default_predictions = np.argmax(
        probabilities,
        axis=1
    )

    default_metrics = calculate_metrics(
        y_validation,
        default_predictions,
        probabilities
    )

    default_metrics["threshold"] = None

    default_metrics["decision_rule"] = (
        "argmax"
    )

    results.append(default_metrics)

    # Seluruh optimasi menggunakan validation.

    for threshold in thresholds:

        predictions = apply_high_threshold(
            probabilities,
            threshold
        )

        metrics = calculate_metrics(
            y_validation,
            predictions,
            probabilities
        )

        metrics["threshold"] = round(
            float(threshold),
            2
        )

        metrics["decision_rule"] = (
            "high_threshold"
        )

        results.append(metrics)

    result_df = pd.DataFrame(results)

    result_df = result_df.sort_values(
        [
            "high_f2",
            "macro_f1",
            "high_precision"
        ],
        ascending=False
    ).reset_index(drop=True)

    result_df.to_csv(
        EVALUATION_DIR
        / f"{model_name}_threshold_search.csv",
        index=False
    )

    best = result_df.iloc[0]

    if best["decision_rule"] == "argmax":

        best_threshold = None

        predictions = default_predictions

    else:

        best_threshold = float(
            best["threshold"]
        )

        predictions = apply_high_threshold(
            probabilities,
            best_threshold
        )

    print(
        "Default High F2:",
        round(
            default_metrics["high_f2"],
            4
        )
    )

    print(
        "Optimized High F2:",
        round(
            float(best["high_f2"]),
            4
        )
    )

    print(
        "Decision rule:",
        best["decision_rule"]
    )

    print(
        "Selected threshold:",
        best_threshold
    )

    return (
        best_threshold,
        predictions,
        str(best["decision_rule"])
    )


# ==========================================
# 11. MENAMPILKAN METRIK
# ==========================================

def print_metrics(metrics):

    print("\nValidation metrics:")

    metric_names = [

        "accuracy",

        "balanced_accuracy",

        "macro_precision",

        "macro_recall",

        "macro_f1",

        "high_precision",

        "high_recall",

        "high_f1",

        "high_f2",

        "high_average_precision"
    ]

    for name in metric_names:

        value = metrics.get(name)

        if value is None:

            print(
                f"{name:25}: N/A"
            )

        else:

            print(
                f"{name:25}: {value:.4f}"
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
# 12. TRAINING MODEL
# ==========================================

def train_model(
    model_name,
    model,
    X_train,
    y_train,
    X_validation,
    y_validation,
    feature_columns
):

    print("\n" + "=" * 60)

    print(
        "TRAINING:",
        model_name.upper()
    )

    print("=" * 60)

    start = time.perf_counter()

    # XGBoost menggunakan sample weight
    # untuk menangani class imbalance.

    if model_name == "xgboost":

        sample_weights = compute_sample_weight(
            class_weight="balanced",
            y=y_train
        )

        model.fit(
            X_train,
            y_train,
            sample_weight=sample_weights
        )

    else:

        model.fit(
            X_train,
            y_train
        )

    training_seconds = (
        time.perf_counter() - start
    )

    print(
        "\nTraining completed in:",
        round(training_seconds, 2),
        "seconds"
    )

    if list(model.classes_) != CLASS_IDS:

        raise ValueError(
            "Unexpected model class order"
        )

    evaluation_start = time.perf_counter()

    probabilities = model.predict_proba(
        X_validation
    )

    if probabilities.shape != (
        len(X_validation), 3
    ):

        raise ValueError(
            "Unexpected probability shape"
        )

    if not np.isfinite(probabilities).all():

        raise ValueError(
            "Invalid model probabilities"
        )

    if not np.allclose(
        probabilities.sum(axis=1),
        1.0,
        atol=1e-5
    ):

        raise ValueError(
            "Probabilities do not sum to one"
        )

    # Threshold optimization.

    threshold, predictions, decision_rule = (
        optimize_threshold(
            y_validation,
            probabilities,
            model_name
        )
    )

    metrics = calculate_metrics(
        y_validation,
        predictions,
        probabilities
    )

    metrics["model"] = model_name

    metrics["training_seconds"] = round(
        training_seconds,
        4
    )

    metrics["evaluation_seconds"] = round(
        time.perf_counter()
        - evaluation_start,
        4
    )

    metrics["decision_threshold"] = threshold

    metrics["decision_rule"] = decision_rule

    print_metrics(metrics)

    # Menyimpan model.

    model_path = (
        MODEL_DIR / f"{model_name}.joblib"
    )

    joblib.dump(
        model,
        model_path,
        compress=3
    )

    # Menyimpan konfigurasi keputusan.

    model_config = {

        "model_name": model_name,

        "model_file": model_path.name,

        "feature_columns": feature_columns,

        "feature_count": len(feature_columns),

        "class_ids": CLASS_IDS,

        "class_names": CLASS_NAMES,

        "decision_rule": decision_rule,

        "high_decision_threshold": threshold,

        "validation_metrics": metrics
    }

    with open(
        MODEL_DIR / f"{model_name}_config.json",
        "w",
        encoding="utf-8"
    ) as file:

        json.dump(
            model_config,
            file,
            indent=4
        )

    save_validation_results(
        model_name,
        y_validation,
        predictions,
        probabilities
    )

    print("\nModel saved:", model_path)

    return metrics


# ==========================================
# 13. FEATURE IMPORTANCE
# ==========================================

def save_feature_importance(
    models,
    feature_columns
):

    print("\nSaving feature importance...")

    for model_name, model in models.items():

        if model_name == "logistic_regression":

            coefficients = (
                model.named_steps[
                    "classifier"
                ].coef_
            )

            importance = np.abs(
                coefficients
            ).mean(axis=0)

        else:

            importance = (
                model.feature_importances_
            )

        importance_df = pd.DataFrame({

            "feature": feature_columns,

            "importance": importance
        })

        importance_df = (
            importance_df.sort_values(
                "importance",
                ascending=False
            )
        )

        importance_df.to_csv(
            EVALUATION_DIR
            / f"{model_name}_feature_importance.csv",
            index=False
        )

        print(
            f"\nTop 10 features: {model_name}"
        )

        print(
            importance_df.head(10)
            .to_string(index=False)
        )


# ==========================================
# 14. PEMILIHAN MODEL TERBAIK
# ==========================================

def select_best_model(results):

    print("\n" + "=" * 60)
    print("MODEL COMPARISON")
    print("=" * 60)

    comparison = pd.DataFrame(results)

    comparison = comparison.sort_values(

        [
            "high_f2",
            "macro_f1",
            "high_precision"
        ],

        ascending=False

    ).reset_index(drop=True)

    comparison.to_csv(
        EVALUATION_DIR
        / "validation_model_comparison.csv",
        index=False
    )

    display_columns = [

        "model",

        "accuracy",

        "macro_f1",

        "high_precision",

        "high_recall",

        "high_f2",

        "high_average_precision",

        "missed_high",

        "false_high_alerts",

        "training_seconds"
    ]

    print(
        comparison[display_columns]
        .round(4)
        .to_string(index=False)
    )

    # Baseline tetap dipertimbangkan
    # sebagai pembanding.

    baseline = comparison[
        comparison["model"]
        == "persistence_baseline"
    ].iloc[0]

    trained_models = comparison[
        comparison["model"]
        != "persistence_baseline"
    ]

    best = trained_models.iloc[0]

    best_name = str(
        best["model"]
    )

    beats_baseline = bool(
        best["high_f2"]
        > baseline["high_f2"]
    )

    # Salin model terpilih.

    selected_model = joblib.load(
        MODEL_DIR / f"{best_name}.joblib"
    )

    joblib.dump(
        selected_model,
        MODEL_DIR / "best_model.joblib",
        compress=3
    )

    with open(
        MODEL_DIR / f"{best_name}_config.json",
        "r",
        encoding="utf-8"
    ) as file:

        best_config = json.load(file)

    best_config["model_file"] = (
        "best_model.joblib"
    )

    best_config["selection_metric"] = (
        "high_f2"
    )

    best_config["selection_dataset"] = (
        "Validation 2024"
    )

    best_config["beats_persistence_baseline"] = (
        beats_baseline
    )

    best_config["baseline_high_f2"] = float(
        baseline["high_f2"]
    )

    best_config["deployment_status"] = (
        "Pending final test evaluation"
    )

    with open(
        MODEL_DIR / "best_model_config.json",
        "w",
        encoding="utf-8"
    ) as file:

        json.dump(
            best_config,
            file,
            indent=4
        )

    print("\n" + "=" * 60)
    print("SELECTED MACHINE LEARNING MODEL")
    print("=" * 60)

    print("Best model:", best_name)

    print(
        "Validation High F2:",
        round(float(best["high_f2"]), 4)
    )

    print(
        "Validation Macro F1:",
        round(float(best["macro_f1"]), 4)
    )

    print(
        "Validation High Recall:",
        round(float(best["high_recall"]), 4)
    )

    print(
        "Beats persistence baseline:",
        beats_baseline
    )

    if not beats_baseline:

        print(
            "WARNING: Selected ML model "
            "does not outperform persistence "
            "on the primary metric."
        )

    print(
        "\nFinal model quality must be "
        "confirmed using test data."
    )

    return comparison


# ==========================================
# 15. MAIN PROGRAM
# ==========================================

def main():

    total_start = time.perf_counter()

    print("=" * 60)
    print("IGNISGUARD AI - MODEL TRAINING")
    print("=" * 60)

    feature_config, thresholds = (
        load_config()
    )

    feature_columns = (
        feature_config["feature_columns"]
    )

    print(
        "Total model features:",
        len(feature_columns)
    )

    print(
        "Low threshold:",
        thresholds["low_threshold"]
    )

    print(
        "High threshold:",
        thresholds["high_threshold"]
    )

    train, validation = load_datasets()

    (
        X_train,
        y_train,
        X_validation,
        y_validation

    ) = prepare_datasets(
        train,
        validation,
        feature_columns
    )

    results = []

    # Persistence baseline.

    baseline_metrics = evaluate_baseline(
        X_validation,
        y_validation,
        thresholds
    )

    results.append(
        baseline_metrics
    )

    # Machine learning models.

    models = build_models()

    for model_name, model in models.items():

        metrics = train_model(

            model_name,

            model,

            X_train,

            y_train,

            X_validation,

            y_validation,

            feature_columns
        )

        results.append(metrics)

    # Feature importance.

    save_feature_importance(
        models,
        feature_columns
    )

    # Model selection.

    comparison = select_best_model(
        results
    )

    total_seconds = (
        time.perf_counter()
        - total_start
    )

    print("\n" + "=" * 60)
    print("TRAINING COMPLETED")
    print("=" * 60)

    print(
        "Total execution time:",
        round(total_seconds, 2),
        "seconds"
    )

    print(
        "Models trained:",
        len(models)
    )

    print(
        "Models compared:",
        len(comparison)
    )

    print(
        "Model directory:",
        MODEL_DIR
    )

    print(
        "Evaluation directory:",
        EVALUATION_DIR
    )

    print(
        "\nTEST DATA NOT USED FOR MODEL SELECTION"
    )

    print(
        "READY FOR FINAL MODEL EVALUATION"
    )

    print("PROCESS COMPLETED")


if __name__ == "__main__":

    main()
