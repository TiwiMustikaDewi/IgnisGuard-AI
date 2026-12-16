
from pathlib import Path
import pandas as pd
import numpy as np

# ==========================================
# 1. KONFIGURASI PATH
# ==========================================

BASE_DIR = Path(__file__).resolve().parents[1]

INPUT_FILE = (
    BASE_DIR / "data/raw/enso/noaa_oni.txt"
)

OUTPUT_DIR = BASE_DIR / "data/processed"

OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

START_YEAR = 2018
END_YEAR = 2025

# ==========================================
# 2. KONVERSI SEASON KE BULAN
# ==========================================

SEASON_MAP = {
    "DJF": 1,
    "JFM": 2,
    "FMA": 3,
    "MAM": 4,
    "AMJ": 5,
    "MJJ": 6,
    "JJA": 7,
    "JAS": 8,
    "ASO": 9,
    "SON": 10,
    "OND": 11,
    "NDJ": 12
}

# ==========================================
# 3. KATEGORISASI ONI
# ==========================================

def classify_oni(value):

    if value >= 0.5:
        return "Warm"

    elif value <= -0.5:
        return "Cold"

    else:
        return "Neutral"


# ==========================================
# 4. MEMBACA DATASET NOAA
# ==========================================

def load_enso():

    if not INPUT_FILE.exists():

        raise FileNotFoundError(
            f"File tidak ditemukan: {INPUT_FILE}"
        )

    df = pd.read_csv(
        INPUT_FILE,
        sep=r"\s+"
    )

    df.columns = (
        df.columns.str.strip().str.upper()
    )

    required_columns = {
        "SEAS",
        "YR",
        "TOTAL",
        "ANOM"
    }

    if not required_columns.issubset(df.columns):

        raise ValueError(
            f"Kolom tidak sesuai: {df.columns.tolist()}"
        )

    print("Raw observations:", len(df))

    df = df.rename(columns={
        "SEAS": "season",
        "YR": "year",
        "TOTAL": "sea_surface_temperature",
        "ANOM": "oni"
    })

    # ======================================
    # 5. PEMBERSIHAN DATA
    # ======================================

    df["season"] = (
        df["season"]
        .str.strip()
        .str.upper()
    )

    df["year"] = pd.to_numeric(
        df["year"],
        errors="coerce"
    )

    df["oni"] = pd.to_numeric(
        df["oni"],
        errors="coerce"
    )

    df["sea_surface_temperature"] = pd.to_numeric(
        df["sea_surface_temperature"],
        errors="coerce"
    )

    df["month"] = df["season"].map(
        SEASON_MAP
    )

    df = df.replace(
        [-999, -999.9, -99.9],
        np.nan
    )

    # Filter periode penelitian

    df = df[
        df["year"].between(
            START_YEAR,
            END_YEAR
        )
    ].copy()

    # Validasi missing values

    required_values = [
        "year",
        "month",
        "oni",
        "sea_surface_temperature"
    ]

    if df[required_values].isna().any().any():

        raise ValueError(
            "Missing values ditemukan"
        )

    if not np.isfinite(
        df[required_values].to_numpy()
    ).all():

        raise ValueError(
            "Ditemukan nilai numerik tidak valid"
        )

    df["year"] = df["year"].astype(int)

    df["month"] = df["month"].astype(int)

    # ======================================
    # 6. VALIDASI PERIODE
    # ======================================

    df = df.sort_values([
        "year",
        "month"
    ]).reset_index(drop=True)

    if df.duplicated([
        "year",
        "month"
    ]).any():

        raise ValueError(
            "Duplikasi periode ditemukan"
        )

    expected_periods = pd.MultiIndex.from_product(
        [
            range(START_YEAR, END_YEAR + 1),
            range(1, 13)
        ],
        names=["year", "month"]
    )

    actual_periods = pd.MultiIndex.from_frame(
        df[["year", "month"]]
    )

    missing_periods = (
        expected_periods.difference(actual_periods)
    )

    if len(missing_periods) > 0:

        print("Missing periods:", missing_periods)

        raise ValueError(
            "Periode ENSO tidak lengkap"
        )

    # ======================================
    # 7. FEATURE PREPARATION
    # ======================================

    df["date"] = pd.to_datetime({
        "year": df["year"],
        "month": df["month"],
        "day": 1
    })

    df["year_month"] = (
        df["date"].dt.strftime("%Y-%m")
    )

    df["oni_category"] = (
        df["oni"].apply(classify_oni)
    )

    # Kandidat fitur historis.
    # Tidak otomatis digunakan dalam model.

    df["oni_lag_3"] = df["oni"].shift(3)

    df = df[[
        "date",
        "year",
        "month",
        "year_month",
        "season",
        "sea_surface_temperature",
        "oni",
        "oni_category",
        "oni_lag_3"
    ]]

    return df


# ==========================================
# 8. RINGKASAN TAHUNAN
# ==========================================

def create_yearly_summary(df):

    summary = (
        df.groupby("year")
        .agg(
            mean_oni=("oni", "mean"),
            min_oni=("oni", "min"),
            max_oni=("oni", "max"),
            mean_sst=(
                "sea_surface_temperature",
                "mean"
            ),
            warm_months=(
                "oni_category",
                lambda x: (x == "Warm").sum()
            ),
            cold_months=(
                "oni_category",
                lambda x: (x == "Cold").sum()
            ),
            neutral_months=(
                "oni_category",
                lambda x: (x == "Neutral").sum()
            )
        )
        .reset_index()
    )

    return summary


# ==========================================
# 9. MAIN PROGRAM
# ==========================================

def main():

    print("=" * 60)
    print("IGNISGUARD AI - ENSO PREPROCESSING")
    print("=" * 60)

    df = load_enso()

    yearly_summary = create_yearly_summary(df)

    # ======================================
    # 10. MENYIMPAN OUTPUT
    # ======================================

    output_csv = (
        OUTPUT_DIR
        / "enso_monthly_2018_2025.csv"
    )

    output_parquet = (
        OUTPUT_DIR
        / "enso_monthly_2018_2025.parquet"
    )

    df.to_csv(
        output_csv,
        index=False
    )

    df.to_parquet(
        output_parquet,
        index=False
    )

    yearly_summary.to_csv(
        OUTPUT_DIR
        / "enso_yearly_summary.csv",
        index=False
    )

    # ======================================
    # 11. VALIDASI AKHIR
    # ======================================

    print("\n" + "=" * 60)
    print("ENSO VALIDATION")
    print("=" * 60)

    print("Total observations:", len(df))

    print(
        "Date range:",
        df["date"].min(),
        "to",
        df["date"].max()
    )

    print(
        "Duplicate periods:",
        df.duplicated(["year", "month"]).sum()
    )

    print("\nONI statistics:")

    print(df["oni"].describe())

    print("\nCategory distribution:")

    print(df["oni_category"].value_counts())

    print("\nMissing values:")

    print(df.isna().sum())

    print("\nYearly summary:")

    print(
        yearly_summary.to_string(index=False)
    )

    print("\nSample monthly data:")

    print(
        df.head(12).to_string(index=False)
    )

    print("\nOutput:", output_csv)

    print("\nPROCESS COMPLETED")


if __name__ == "__main__":
    main()
