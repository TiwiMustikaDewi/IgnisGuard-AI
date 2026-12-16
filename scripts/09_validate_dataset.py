
from pathlib import Path
import calendar
import pandas as pd
import numpy as np

# ==========================================
# 1. KONFIGURASI PATH
# ==========================================

BASE_DIR = Path(__file__).resolve().parents[1]

DATA_DIR = BASE_DIR / "data/processed"

INPUT_FILE = (
    DATA_DIR / "ignisguard_master_dataset.parquet"
)

OUTPUT_FILE = (
    DATA_DIR / "master_validation_audit.csv"
)

KEYS = [
    "district_id",
    "year",
    "month"
]

EXPECTED_DISTRICTS = 519
EXPECTED_MONTHS = 96
EXPECTED_ROWS = 49824
EXPECTED_HOTSPOTS = 1114114

AUDIT = []

# ==========================================
# 2. KONFIGURASI VARIABEL
# ==========================================

CLIMATE_COLUMNS = [
    "T2M",
    "T2M_MAX",
    "T2M_MIN",
    "RH2M",
    "PRECTOTCORR",
    "WS10M",
    "GWETTOP",
    "GWETROOT",
    "rainfall_monthly_mm"
]

HOTSPOT_COUNT_COLUMNS = [
    "hotspot_count",
    "high_confidence_count",
    "nominal_confidence_count",
    "active_fire_days",
    "total_frp"
]

HOTSPOT_STAT_COLUMNS = [
    "mean_frp",
    "max_frp",
    "mean_brightness_i4",
    "high_confidence_ratio"
]

REQUIRED_COLUMNS = [
    "district_id",
    "district_name",
    "latitude",
    "longitude",
    "year",
    "month",
    "date",
    "year_month",
    "hotspot_archive_available",
    "hotspot_record_present",
    "hotspot_status",
    "oni",
    "oni_category",
    "oni_lag_3",
    "season",
    "sea_surface_temperature"
] + CLIMATE_COLUMNS \
  + HOTSPOT_COUNT_COLUMNS \
  + HOTSPOT_STAT_COLUMNS

# ==========================================
# 3. FUNGSI AUDIT
# ==========================================

def check(name, condition, details=""):

    passed = bool(condition)

    AUDIT.append({
        "check": name,
        "passed": passed,
        "details": str(details)
    })

    status = "PASS" if passed else "FAIL"

    print(f"[{status}] {name}")

    if details != "":
        print(f"       {details}")

    return passed


# ==========================================
# 4. MEMBACA DATASET
# ==========================================

def load_dataset():

    if not INPUT_FILE.exists():

        raise FileNotFoundError(
            f"File tidak ditemukan: {INPUT_FILE}"
        )

    df = pd.read_parquet(INPUT_FILE)

    df["date"] = pd.to_datetime(
        df["date"],
        errors="raise"
    )

    print("Total rows:", len(df))
    print("Total columns:", len(df.columns))

    return df


# ==========================================
# 5. VALIDASI STRUKTUR
# ==========================================

def validate_structure(df):

    print("\n--- STRUCTURAL VALIDATION ---")

    missing_columns = (
        set(REQUIRED_COLUMNS)
        - set(df.columns)
    )

    check(
        "Required columns",
        len(missing_columns) == 0,
        f"Missing columns: {missing_columns}"
    )

    if missing_columns:

        pd.DataFrame(AUDIT).to_csv(
            OUTPUT_FILE,
            index=False
        )

        raise ValueError(
            "Struktur dataset tidak lengkap"
        )

    check(
        "Total master rows",
        len(df) == EXPECTED_ROWS,
        len(df)
    )

    check(
        "Unique district features",
        df["district_id"].nunique()
        == EXPECTED_DISTRICTS,
        df["district_id"].nunique()
    )

    check(
        "Duplicate district-month keys",
        df.duplicated(KEYS).sum() == 0,
        df.duplicated(KEYS).sum()
    )

    check(
        "Missing primary keys",
        not df[KEYS].isna().any().any()
    )


# ==========================================
# 6. VALIDASI SPASIAL
# ==========================================

def validate_spatial(df):

    print("\n--- SPATIAL VALIDATION ---")

    spatial_columns = [
        "district_id",
        "district_name",
        "latitude",
        "longitude"
    ]

    check(
        "Spatial missing values",
        not df[spatial_columns].isna().any().any()
    )

    check(
        "Latitude range",
        df["latitude"].between(-90, 90).all()
    )

    check(
        "Longitude range",
        df["longitude"].between(-180, 180).all()
    )

    # Identitas dan koordinat harus konsisten
    # pada seluruh periode setiap wilayah.

    consistency = (
        df.groupby("district_id")[
            [
                "district_name",
                "latitude",
                "longitude"
            ]
        ].nunique()
    )

    check(
        "District spatial consistency",
        (consistency == 1).all().all()
    )


# ==========================================
# 7. VALIDASI TEMPORAL
# ==========================================

def validate_temporal(df):

    print("\n--- TEMPORAL VALIDATION ---")

    check(
        "Year range",
        df["year"].between(2018, 2025).all()
    )

    check(
        "Month range",
        df["month"].between(1, 12).all()
    )

    check(
        "Monthly periods",
        df["date"].nunique() == EXPECTED_MONTHS,
        df["date"].nunique()
    )

    check(
        "Date consistency",
        (
            (df["date"].dt.year == df["year"])
            &
            (df["date"].dt.month == df["month"])
            &
            (df["date"].dt.day == 1)
        ).all()
    )

    observations = (
        df.groupby("district_id").size()
    )

    check(
        "Complete district time series",
        (observations == EXPECTED_MONTHS).all()
    )

    expected_keys = pd.MultiIndex.from_product(
        [
            df["district_id"].unique(),
            range(2018, 2026),
            range(1, 13)
        ],
        names=KEYS
    )

    actual_keys = pd.MultiIndex.from_frame(
        df[KEYS]
    )

    missing_keys = expected_keys.difference(
        actual_keys
    )

    extra_keys = actual_keys.difference(
        expected_keys
    )

    check(
        "Complete district-month grid",
        len(missing_keys) == 0
        and len(extra_keys) == 0,
        f"Missing: {len(missing_keys)}, "
        f"Extra: {len(extra_keys)}"
    )


# ==========================================
# 8. VALIDASI METEOROLOGI
# ==========================================

def validate_climate(df):

    print("\n--- CLIMATE VALIDATION ---")

    check(
        "Climate missing values",
        not df[CLIMATE_COLUMNS].isna().any().any()
    )

    check(
        "Climate finite values",
        np.isfinite(
            df[CLIMATE_COLUMNS].to_numpy()
        ).all()
    )

    check(
        "Relative humidity range",
        df["RH2M"].between(0, 100).all()
    )

    check(
        "Non-negative precipitation",
        (df["PRECTOTCORR"] >= 0).all()
    )

    check(
        "Non-negative monthly rainfall",
        (df["rainfall_monthly_mm"] >= 0).all()
    )

    check(
        "Non-negative wind speed",
        (df["WS10M"] >= 0).all()
    )

    check(
        "Surface soil wetness range",
        df["GWETTOP"].between(0, 1).all()
    )

    check(
        "Root zone soil wetness range",
        df["GWETROOT"].between(0, 1).all()
    )

    check(
        "Temperature minimum consistency",
        (df["T2M_MIN"] <= df["T2M"]).all()
    )

    check(
        "Temperature maximum consistency",
        (df["T2M"] <= df["T2M_MAX"]).all()
    )

    days = df["date"].dt.days_in_month

    expected_rainfall = (
        df["PRECTOTCORR"] * days
    )

    check(
        "Monthly rainfall conversion",
        np.allclose(
            df["rainfall_monthly_mm"],
            expected_rainfall,
            atol=0.02,
            rtol=0
        )
    )


# ==========================================
# 9. VALIDASI HOTSPOT
# ==========================================

def validate_hotspots(df):

    print("\n--- HOTSPOT VALIDATION ---")

    available = df[
        "hotspot_archive_available"
    ]

    recorded = df[
        "hotspot_record_present"
    ]

    unavailable = ~available

    no_detection = available & ~recorded

    expected_available = df["date"].between(
        "2018-04-01",
        "2025-12-01"
    )

    check(
        "Archive period consistency",
        available.eq(expected_available).all()
    )

    check(
        "Archive available observations",
        available.sum() == 48267,
        available.sum()
    )

    check(
        "Archive unavailable observations",
        unavailable.sum() == 1557,
        unavailable.sum()
    )

    check(
        "Detection observations",
        recorded.sum() == 28226,
        recorded.sum()
    )

    check(
        "No recorded detection observations",
        no_detection.sum() == 20041,
        no_detection.sum()
    )

    check(
        "No detections outside archive",
        not (recorded & unavailable).any()
    )

    check(
        "Total mapped hotspots",
        df["hotspot_count"].sum()
        == EXPECTED_HOTSPOTS,
        df["hotspot_count"].sum()
    )

    observed = df.loc[available]

    positive = df.loc[recorded]

    check(
        "Non-negative hotspot values",
        (
            observed[HOTSPOT_COUNT_COLUMNS]
            >= 0
        ).all().all()
    )

    integer_columns = [
        "hotspot_count",
        "high_confidence_count",
        "nominal_confidence_count",
        "active_fire_days"
    ]

    check(
        "Integer hotspot counts",
        (
            observed[integer_columns] % 1 == 0
        ).all().all()
    )

    check(
        "Positive recorded detections",
        (positive["hotspot_count"] > 0).all()
    )

    check(
        "Confidence count consistency",
        (
            observed["high_confidence_count"]
            +
            observed["nominal_confidence_count"]
            ==
            observed["hotspot_count"]
        ).all()
    )

    expected_ratio = (
        positive["high_confidence_count"]
        / positive["hotspot_count"]
    )

    check(
        "High confidence ratio consistency",
        np.allclose(
            positive["high_confidence_ratio"],
            expected_ratio,
            atol=0.0001
        )
    )

    check(
        "Active fire days range",
        (
            observed["active_fire_days"]
            <= observed["date"].dt.days_in_month
        ).all()
        and
        (
            observed["active_fire_days"]
            <= observed["hotspot_count"]
        ).all()
    )

    check(
        "Positive active days",
        (positive["active_fire_days"] >= 1).all()
    )

    check(
        "FRP minimum consistency",
        (positive["mean_frp"] >= 0).all()
    )

    check(
        "FRP maximum consistency",
        (
            positive["max_frp"] + 0.0001
            >= positive["mean_frp"]
        ).all()
    )

    expected_total_frp = (
        positive["mean_frp"]
        * positive["hotspot_count"]
    )

    check(
        "FRP aggregation consistency",
        np.allclose(
            positive["total_frp"],
            expected_total_frp,
            rtol=0.0001,
            atol=0.01
        )
    )

    expected_status = np.select(
        [unavailable, recorded],
        [
            "Archive unavailable",
            "Detection recorded"
        ],
        default="No recorded detection"
    )

    check(
        "Hotspot status consistency",
        (df["hotspot_status"] == expected_status).all()
    )


# ==========================================
# 10. VALIDASI MISSING VALUES
# ==========================================

def validate_missing_values(df):

    print("\n--- MISSING VALUE VALIDATION ---")

    available = df[
        "hotspot_archive_available"
    ]

    recorded = df[
        "hotspot_record_present"
    ]

    no_detection = available & ~recorded

    check(
        "Unavailable archive remains missing",
        df.loc[
            ~available,
            HOTSPOT_COUNT_COLUMNS
        ].isna().all().all()
    )

    check(
        "Available archive count completeness",
        df.loc[
            available,
            HOTSPOT_COUNT_COLUMNS
        ].notna().all().all()
    )

    check(
        "No detection count equals zero",
        (
            df.loc[
                no_detection,
                HOTSPOT_COUNT_COLUMNS
            ] == 0
        ).all().all()
    )

    check(
        "Undefined hotspot statistics remain missing",
        df.loc[
            ~recorded,
            HOTSPOT_STAT_COLUMNS
        ].isna().all().all()
    )

    check(
        "Recorded hotspot statistics complete",
        df.loc[
            recorded,
            HOTSPOT_STAT_COLUMNS
        ].notna().all().all()
    )


# ==========================================
# 11. VALIDASI NOAA ENSO
# ==========================================

def validate_enso(df):

    print("\n--- ENSO VALIDATION ---")

    check(
        "ONI missing values",
        df["oni"].isna().sum() == 0
    )

    check(
        "ONI finite values",
        np.isfinite(df["oni"]).all()
    )

    monthly = (
        df.groupby(["year", "month"])
        ["oni"].nunique()
    )

    check(
        "National ONI monthly consistency",
        (monthly == 1).all()
    )

    expected_category = np.select(
        [
            df["oni"] >= 0.5,
            df["oni"] <= -0.5
        ],
        ["Warm", "Cold"],
        default="Neutral"
    )

    check(
        "ONI category consistency",
        (
            df["oni_category"]
            == expected_category
        ).all()
    )

    monthly_enso = (
        df[
            [
                "date",
                "oni",
                "oni_lag_3"
            ]
        ]
        .drop_duplicates()
        .sort_values("date")
    )

    check(
        "Unique monthly ENSO records",
        len(monthly_enso) == 96
    )

    check(
        "ONI lag 3 consistency",
        np.allclose(
            monthly_enso["oni_lag_3"],
            monthly_enso["oni"].shift(3),
            equal_nan=True
        )
    )


# ==========================================
# 12. MACHINE LEARNING READINESS
# ==========================================

def validate_ml_readiness(df):

    print("\n--- ML READINESS ---")

    available = df[
        df["hotspot_archive_available"]
    ].copy()

    check(
        "Historical hotspot target available",
        available["hotspot_count"].notna().all()
    )

    check(
        "Historical climate features available",
        available[CLIMATE_COLUMNS]
        .notna().all().all()
    )

    print(
        "Available historical rows:",
        len(available)
    )

    print(
        "Available historical districts:",
        available["district_id"].nunique()
    )

    print(
        "Available historical months:",
        available["date"].nunique()
    )

    # Rencana pembagian berdasarkan
    # periode target, bukan random split.

    periods = [
        ("Training candidate", 2019, 2023),
        ("Validation candidate", 2024, 2024),
        ("Testing candidate", 2025, 2025)
    ]

    print("\nCandidate temporal split:")

    for label, start, end in periods:

        subset = available[
            available["year"].between(
                start,
                end
            )
        ]

        print(
            f"{label}: "
            f"{start}-{end} | "
            f"{len(subset):,} rows"
        )

    print(
        "\nFinal model split will be created "
        "after feature engineering."
    )


# ==========================================
# 13. MENYIMPAN PROFIL DATASET
# ==========================================

def save_dataset_profile(df):

    profile = pd.DataFrame({
        "column": df.columns,
        "dtype": [
            str(dtype)
            for dtype in df.dtypes
        ],
        "missing_count":
            df.isna().sum().values,
        "missing_percentage":
            (
                df.isna().mean() * 100
            ).round(4).values,
        "unique_values":
            df.nunique().values
    })

    profile.to_csv(
        DATA_DIR / "master_dataset_profile.csv",
        index=False
    )

    numeric_summary = (
        df.select_dtypes(include="number")
        .describe()
        .transpose()
    )

    numeric_summary.to_csv(
        DATA_DIR / "master_numeric_statistics.csv"
    )


# ==========================================
# 14. MAIN PROGRAM
# ==========================================

def main():

    print("=" * 60)
    print("IGNISGUARD AI - MASTER DATASET VALIDATION")
    print("=" * 60)

    df = load_dataset()

    validate_structure(df)
    validate_spatial(df)
    validate_temporal(df)
    validate_climate(df)
    validate_hotspots(df)
    validate_missing_values(df)
    validate_enso(df)
    validate_ml_readiness(df)

    save_dataset_profile(df)

    audit = pd.DataFrame(AUDIT)

    audit.to_csv(
        OUTPUT_FILE,
        index=False
    )

    total_checks = len(audit)

    passed_checks = int(
        audit["passed"].sum()
    )

    failed_checks = (
        total_checks - passed_checks
    )

    print("\n" + "=" * 60)
    print("FINAL VALIDATION REPORT")
    print("=" * 60)

    print("Total checks:", total_checks)
    print("Passed checks:", passed_checks)
    print("Failed checks:", failed_checks)

    print(
        "Validation pass rate:",
        f"{passed_checks / total_checks * 100:.2f}%"
    )

    print("\nAudit file:", OUTPUT_FILE)

    if failed_checks == 0:

        print("\nALL VALIDATION CHECKS PASSED")
        print("READY FOR FEATURE ENGINEERING")
        print("PROCESS COMPLETED")

    else:

        print("\nFAILED VALIDATION CHECKS:")

        print(
            audit[
                ~audit["passed"]
            ].to_string(index=False)
        )

        raise ValueError(
            "Master dataset validation failed. "
            "Review the audit before training."
        )


if __name__ == "__main__":
    main()
