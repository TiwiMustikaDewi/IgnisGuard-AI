from pathlib import Path
import json
import pandas as pd
import numpy as np

# ==========================================
# 1. KONFIGURASI PATH
# ==========================================

BASE_DIR = Path(__file__).resolve().parents[1]

DATA_DIR = BASE_DIR / "data/processed"

MODEL_DIR = BASE_DIR / "machine-learning/models"

MODEL_DIR.mkdir(parents=True, exist_ok=True)

INPUT_FILE = (
    DATA_DIR / "ignisguard_master_dataset.parquet"
)

KEYS = [
    "district_id",
    "year",
    "month"
]

# Jeda konservatif ketersediaan data
MIN_LAG = 2

LAG_PERIODS = [2, 3, 4, 6]

ROLLING_WINDOWS = [3, 6]

CLASS_NAMES = {
    0: "Low",
    1: "Moderate",
    2: "High"
}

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

HOTSPOT_COLUMNS = [
    "hotspot_count",
    "high_confidence_count",
    "total_frp",
    "active_fire_days"
]

# ==========================================
# 2. MEMBACA MASTER DATASET
# ==========================================

def load_dataset():

    if not INPUT_FILE.exists():

        raise FileNotFoundError(
            f"File tidak ditemukan: {INPUT_FILE}"
        )

    df = pd.read_parquet(INPUT_FILE)

    df["date"] = pd.to_datetime(df["date"])

    df = df.sort_values([
        "district_id",
        "date"
    ]).reset_index(drop=True)

    if df.duplicated(KEYS).any():

        raise ValueError(
            "Duplicate district-month keys"
        )

    print("Master dataset rows:", len(df))
    print("Master dataset columns:", len(df.columns))

    return df


# ==========================================
# 3. SPATIAL DAN SEASONAL FEATURES
# ==========================================

def create_spatial_seasonal_features(df):

    print("\nCreating spatial and seasonal features...")

    df = df.copy()

    df["month_sin"] = np.sin(
        2 * np.pi * (df["month"] - 1) / 12
    )

    df["month_cos"] = np.cos(
        2 * np.pi * (df["month"] - 1) / 12
    )

    df["temperature_range"] = (
        df["T2M_MAX"] - df["T2M_MIN"]
    )

    features = [
        "latitude",
        "longitude",
        "month_sin",
        "month_cos"
    ]

    return df, features


# ==========================================
# 4. LAG FEATURES
# ==========================================

def create_lag_features(df):

    print("\nCreating historical lag features...")

    features = {}

    source_columns = (
        CLIMATE_COLUMNS
        + HOTSPOT_COLUMNS
        + ["temperature_range"]
    )

    grouped = df.groupby(
        "district_id",
        sort=False
    )

    for column in source_columns:

        for lag in LAG_PERIODS:

            feature_name = (
                f"{column}_lag_{lag}"
            )

            features[feature_name] = (
                grouped[column].shift(lag)
            )

    feature_df = pd.DataFrame(
        features,
        index=df.index
    )

    df = pd.concat(
        [df, feature_df],
        axis=1
    )

    print(
        "Lag features created:",
        len(features)
    )

    return df, list(features.keys())


# ==========================================
# 5. ROLLING STATISTICS
# ==========================================

def create_rolling_features(df):

    print("\nCreating rolling statistics...")

    features = {}

    rolling_columns = [
        "hotspot_count",
        "total_frp",
        "rainfall_monthly_mm",
        "T2M",
        "RH2M",
        "GWETTOP",
        "GWETROOT"
    ]

    for column in rolling_columns:

        grouped = df.groupby(
            "district_id",
            sort=False
        )[column]

        for window in ROLLING_WINDOWS:

            mean_name = (
                f"{column}_rolling_mean_{window}"
            )

            features[mean_name] = (
                grouped.transform(
                    lambda x: (
                        x.shift(MIN_LAG)
                        .rolling(
                            window,
                            min_periods=window
                        )
                        .mean()
                    )
                )
            )

            if column == "hotspot_count":

                max_name = (
                    f"{column}_rolling_max_{window}"
                )

                std_name = (
                    f"{column}_rolling_std_{window}"
                )

                features[max_name] = (
                    grouped.transform(
                        lambda x: (
                            x.shift(MIN_LAG)
                            .rolling(
                                window,
                                min_periods=window
                            )
                            .max()
                        )
                    )
                )

                features[std_name] = (
                    grouped.transform(
                        lambda x: (
                            x.shift(MIN_LAG)
                            .rolling(
                                window,
                                min_periods=window
                            )
                            .std(ddof=0)
                        )
                    )
                )

    feature_df = pd.DataFrame(
        features,
        index=df.index
    )

    df = pd.concat(
        [df, feature_df],
        axis=1
    )

    print(
        "Rolling features created:",
        len(features)
    )

    return df, list(features.keys())


# ==========================================
# 6. TREND FEATURES
# ==========================================

def create_trend_features(df):

    print("\nCreating trend features...")

    df = df.copy()

    df["hotspot_change"] = (
        df["hotspot_count_lag_2"]
        - df["hotspot_count_lag_3"]
    )

    df["hotspot_growth_ratio"] = (
        (
            df["hotspot_count_lag_2"]
            - df["hotspot_count_lag_3"]
        )
        /
        (
            df["hotspot_count_lag_3"] + 1
        )
    )

    df["rainfall_change"] = (
        df["rainfall_monthly_mm_lag_2"]
        - df["rainfall_monthly_mm_lag_3"]
    )

    df["humidity_change"] = (
        df["RH2M_lag_2"]
        - df["RH2M_lag_3"]
    )

    df["soil_wetness_change"] = (
        df["GWETTOP_lag_2"]
        - df["GWETTOP_lag_3"]
    )

    features = [
        "hotspot_change",
        "hotspot_growth_ratio",
        "rainfall_change",
        "humidity_change",
        "soil_wetness_change"
    ]

    return df, features


# ==========================================
# 7. MENYIAPKAN TARGET PREDIKSI
# ==========================================

def prepare_target(df):

    print("\nPreparing prediction target...")

    df = df.copy()

    # Setiap baris mewakili bulan target.
    # Fitur historis sudah digeser sebelumnya.

    df["target_hotspot_count"] = (
        df["hotspot_count"]
    )

    df["target_date"] = df["date"]

    df["target_year"] = df["year"]

    df["target_month"] = df["month"]

    df["prediction_origin"] = (
        df["target_date"]
        - pd.DateOffset(months=1)
    )

    df["latest_feature_date"] = (
        df["target_date"]
        - pd.DateOffset(months=MIN_LAG)
    )

    return df


# ==========================================
# 8. MEMBERSIHKAN FEATURE DATASET
# ==========================================

def clean_feature_dataset(df, feature_columns):

    print("\nCleaning feature dataset...")

    before = len(df)

    # Hanya periode dengan target tersedia

    df = df[
        df["hotspot_archive_available"]
    ].copy()

    # Periode target penelitian 2019-2025

    df = df[
        df["target_year"].between(
            2019,
            2025
        )
    ].copy()

    candidate_rows = len(df)

    required = (
        feature_columns
        + ["target_hotspot_count"]
    )

    # Nilai kosong dari lag historis tidak
    # diubah menjadi nol secara sembarangan.

    df = df.dropna(
        subset=required
    ).copy()

    if not np.isfinite(
        df[required].to_numpy()
    ).all():

        raise ValueError(
            "Non-finite feature values detected"
        )

    df = df.reset_index(drop=True)

    print("Initial rows:", before)

    print(
        "Candidate rows:",
        candidate_rows
    )

    print(
        "Rows removed due to missing history:",
        candidate_rows - len(df)
    )

    print("Final feature rows:", len(df))

    return df


# ==========================================
# 9. TEMPORAL SPLIT
# ==========================================

def assign_temporal_split(df):

    print("\nAssigning temporal split...")

    df = df.copy()

    df["split"] = np.select(
        [
            df["target_year"].between(
                2019,
                2023
            ),

            df["target_year"] == 2024,

            df["target_year"] == 2025
        ],

        [
            "train",
            "validation",
            "test"
        ],

        default="excluded"
    )

    if (df["split"] == "excluded").any():

        raise ValueError(
            "Unexpected split period"
        )

    print(
        df["split"].value_counts()
    )

    return df


# ==========================================
# 10. MENENTUKAN BATAS KELAS
# ==========================================

def create_risk_classes(df):

    print("\nCreating activity classes...")

    df = df.copy()

    train = df[
        df["split"] == "train"
    ]

    if train.empty:

        raise ValueError(
            "Training dataset is empty"
        )

    # Threshold dihitung dari training saja.

    low_threshold = float(
        train["target_hotspot_count"]
        .quantile(0.50)
    )

    high_threshold = float(
        train["target_hotspot_count"]
        .quantile(0.85)
    )

    if low_threshold >= high_threshold:

        raise ValueError(
            "Class thresholds overlap"
        )

    df["target_class"] = np.select(
        [
            df["target_hotspot_count"]
            <= low_threshold,

            df["target_hotspot_count"]
            <= high_threshold
        ],

        [0, 1],

        default=2
    ).astype(int)

    df["target_label"] = (
        df["target_class"].map(CLASS_NAMES)
    )

    thresholds = {
        "low_threshold": low_threshold,
        "high_threshold": high_threshold,
        "low_percentile": 0.50,
        "high_percentile": 0.85,
        "threshold_source": "Training 2019-2023",
        "target": "Monthly mapped hotspot count",
        "class_names": CLASS_NAMES
    }

    print(
        "Low threshold:",
        low_threshold
    )

    print(
        "High threshold:",
        high_threshold
    )

    print("\nClass distribution:")

    print(
        df["target_label"].value_counts()
    )

    print("\nClass distribution by split:")

    print(
        pd.crosstab(
            df["split"],
            df["target_label"]
        )
    )

    return df, thresholds


# ==========================================
# 11. VALIDASI FEATURE DATASET
# ==========================================

def validate_features(df, feature_columns):

    print("\n--- FEATURE VALIDATION ---")

    checks = {}

    checks["unique_district_month"] = (
        not df.duplicated(KEYS).any()
    )

    checks["no_missing_features"] = (
        not df[feature_columns]
        .isna().any().any()
    )

    checks["finite_features"] = (
        np.isfinite(
            df[feature_columns].to_numpy()
        ).all()
    )

    checks["no_missing_target"] = (
        df["target_class"].notna().all()
    )

    checks["valid_target_classes"] = (
        df["target_class"]
        .isin([0, 1, 2]).all()
    )

    checks["unique_feature_names"] = (
        len(feature_columns)
        == len(set(feature_columns))
    )

    checks["historical_feature_dates"] = (
        (
            df["latest_feature_date"]
            < df["prediction_origin"]
        ).all()
    )

    checks["all_splits_available"] = (
        set(df["split"].unique())
        == {"train", "validation", "test"}
    )

    # Kolom kontemporer dan target tidak
    # boleh digunakan sebagai fitur model.

    forbidden_columns = {
        "target_hotspot_count",
        "target_class",
        "target_label",
        "hotspot_count",
        "high_confidence_count",
        "total_frp",
        "active_fire_days",
        "oni",
        "oni_lag_3",
        "population_total",
        "vulnerable_population",
        "temperature_range",
        "split"
    } | set(CLIMATE_COLUMNS)

    checks["no_forbidden_features"] = (
        not bool(
            forbidden_columns.intersection(
                feature_columns
            )
        )
    )

    train = df[df["split"] == "train"]

    validation = df[
        df["split"] == "validation"
    ]

    test = df[df["split"] == "test"]

    checks["chronological_split"] = (
        train["target_date"].max()
        < validation["target_date"].min()
        and
        validation["target_date"].max()
        < test["target_date"].min()
    )

    for split_name in [
        "train",
        "validation",
        "test"
    ]:

        subset = df[
            df["split"] == split_name
        ]

        checks[f"{split_name}_has_all_classes"] = (
            set(subset["target_class"].unique())
            == {0, 1, 2}
        )

    audit = pd.DataFrame([
        {
            "check": name,
            "passed": bool(result)
        }
        for name, result in checks.items()
    ])

    for _, row in audit.iterrows():

        status = (
            "PASS"
            if row["passed"]
            else "FAIL"
        )

        print(
            f"[{status}] {row['check']}"
        )

    audit.to_csv(
        DATA_DIR / "feature_validation_audit.csv",
        index=False
    )

    if not audit["passed"].all():

        raise ValueError(
            "Feature validation failed"
        )

    return audit


# ==========================================
# 12. MENYIMPAN DATASET MACHINE LEARNING
# ==========================================

def save_outputs(
    df,
    feature_columns,
    thresholds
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
        "split"
    ]

    output = df[
        metadata_columns + feature_columns
    ].copy()

    output.to_parquet(
        DATA_DIR / "ml_feature_dataset.parquet",
        index=False
    )

    output.to_csv(
        DATA_DIR / "ml_feature_dataset.csv",
        index=False
    )

    # Simpan dataset setiap split

    for split_name in [
        "train",
        "validation",
        "test"
    ]:

        subset = output[
            output["split"] == split_name
        ]

        subset.to_parquet(
            DATA_DIR / f"ml_{split_name}.parquet",
            index=False
        )

    # Daftar fitur yang boleh digunakan model

    feature_config = {
        "feature_columns": feature_columns,
        "feature_count": len(feature_columns),
        "target_column": "target_class",
        "minimum_lag": MIN_LAG,
        "lag_periods": LAG_PERIODS,
        "rolling_windows": ROLLING_WINDOWS,
        "train_period": "2019-2023",
        "validation_period": "2024",
        "test_period": "2025",
        "excluded_sources": [
            "BPS Population",
            "NOAA ONI"
        ]
    }

    with open(
        MODEL_DIR / "feature_config.json",
        "w",
        encoding="utf-8"
    ) as file:

        json.dump(
            feature_config,
            file,
            indent=4
        )

    with open(
        MODEL_DIR / "class_thresholds.json",
        "w",
        encoding="utf-8"
    ) as file:

        json.dump(
            thresholds,
            file,
            indent=4
        )

    summary = (
        output.groupby([
            "split",
            "target_class",
            "target_label"
        ])
        .size()
        .reset_index(name="observations")
    )

    summary.to_csv(
        DATA_DIR / "ml_class_distribution.csv",
        index=False
    )

    return output


# ==========================================
# 13. MAIN PROGRAM
# ==========================================

def main():

    print("=" * 60)
    print("IGNISGUARD AI - FEATURE ENGINEERING")
    print("=" * 60)

    df = load_dataset()

    feature_columns = []

    df, features = (
        create_spatial_seasonal_features(df)
    )

    feature_columns.extend(features)

    df, features = create_lag_features(df)

    feature_columns.extend(features)

    df, features = create_rolling_features(df)

    feature_columns.extend(features)

    df, features = create_trend_features(df)

    feature_columns.extend(features)

    df = prepare_target(df)

    df = clean_feature_dataset(
        df,
        feature_columns
    )

    df = assign_temporal_split(df)

    df, thresholds = create_risk_classes(df)

    audit = validate_features(
        df,
        feature_columns
    )

    output = save_outputs(
        df,
        feature_columns,
        thresholds
    )

    print("\n" + "=" * 60)
    print("FEATURE ENGINEERING REPORT")
    print("=" * 60)

    print(
        "Total feature rows:",
        len(output)
    )

    print(
        "Total model features:",
        len(feature_columns)
    )

    print(
        "Total districts:",
        output["district_id"].nunique()
    )

    print(
        "Missing model features:",
        output[feature_columns]
        .isna().sum().sum()
    )

    print(
        "Passed validation checks:",
        audit["passed"].sum(),
        "/",
        len(audit)
    )

    print("\nTEMPORAL SPLIT:")

    for split_name in [
        "train",
        "validation",
        "test"
    ]:

        subset = output[
            output["split"] == split_name
        ]

        print(
            f"{split_name.upper()}: "
            f"{len(subset):,} rows | "
            f"{subset['target_date'].min()} "
            f"to {subset['target_date'].max()}"
        )

    print("\nSAMPLE FEATURE DATA:")

    sample_columns = [
        "district_name",
        "target_date",
        "hotspot_count_lag_2",
        "hotspot_count_rolling_mean_3",
        "rainfall_monthly_mm_lag_2",
        "target_hotspot_count",
        "target_label",
        "split"
    ]

    print(
        output[sample_columns]
        .head(15)
        .to_string(index=False)
    )

    print("\nOutput directory:", DATA_DIR)

    print("\nALL FEATURE VALIDATION CHECKS PASSED")
    print("READY FOR MODEL TRAINING")
    print("PROCESS COMPLETED")


if __name__ == "__main__":
    main()