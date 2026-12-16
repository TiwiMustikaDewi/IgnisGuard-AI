
from pathlib import Path
import re
import pandas as pd
import numpy as np

# ==========================================
# KONFIGURASI PATH
# ==========================================

BASE_DIR = Path(__file__).resolve().parents[1]

INPUT_DIR = BASE_DIR / "data/raw/hotspot"
OUTPUT_DIR = BASE_DIR / "data/processed"

OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

START_YEAR = 2018
END_YEAR = 2025

REQUIRED_COLUMNS = [
    "latitude",
    "longitude",
    "acq_date",
    "acq_time",
    "confidence",
    "frp",
    "bright_ti4",
    "bright_ti5",
    "daynight",
    "type",
    "satellite",
    "instrument"
]

# ==========================================
# MEMBACA DATASET
# ==========================================

def load_hotspot_data():

    files = sorted(
        INPUT_DIR.glob(
            "viirs-jpss1_*_Indonesia.csv"
        )
    )

    if not files:
        raise FileNotFoundError(
            "File NASA FIRMS tidak ditemukan."
        )

    selected_files = []

    for file in files:

        match = re.search(
            r"_(\d{4})_Indonesia",
            file.name
        )

        if match:

            year = int(match.group(1))

            if START_YEAR <= year <= END_YEAR:
                selected_files.append((file, year))

    expected_years = set(
        range(START_YEAR, END_YEAR + 1)
    )

    found_years = {
        year for _, year in selected_files
    }

    if found_years != expected_years:

        missing = expected_years - found_years

        raise ValueError(
            f"File tahun yang belum tersedia: {missing}"
        )

    frames = []
    raw_summary = []

    for file, year in selected_files:

        df = pd.read_csv(
            file,
            low_memory=False
        )

        df.columns = (
            df.columns.str.strip().str.lower()
        )

        missing_columns = (
            set(REQUIRED_COLUMNS) - set(df.columns)
        )

        if missing_columns:

            raise ValueError(
                f"{file.name}: {missing_columns}"
            )

        df["source_file"] = file.name
        df["source_year"] = year

        raw_summary.append({
            "year": year,
            "raw_records": len(df)
        })

        frames.append(df)

        print(
            f"Loaded {file.name}: "
            f"{len(df):,} records"
        )

    combined = pd.concat(
        frames,
        ignore_index=True
    )

    return combined, pd.DataFrame(raw_summary)


# ==========================================
# PEMBERSIHAN DATA
# ==========================================

def clean_hotspot_data(df):

    audit = []

    def record_step(name, before, after):

        audit.append({
            "step": name,
            "before": before,
            "after": after,
            "removed": before - after
        })

    # Konversi tipe data numerik

    numeric_columns = [
        "latitude",
        "longitude",
        "frp",
        "bright_ti4",
        "bright_ti5",
        "type"
    ]

    for column in numeric_columns:

        df[column] = pd.to_numeric(
            df[column],
            errors="coerce"
        )

    # Konversi tanggal

    df["acq_date"] = pd.to_datetime(
        df["acq_date"],
        errors="coerce"
    )

    # Normalisasi confidence

    df["confidence"] = (
        df["confidence"]
        .astype("string")
        .str.strip()
        .str.lower()
    )

    print("\nConfidence sebelum filtering:")

    print(
        df["confidence"].value_counts(
            dropna=False
        )
    )

    print("\nFire type sebelum filtering:")

    print(
        df["type"].value_counts(
            dropna=False
        )
    )

    # Menghapus data dengan nilai penting kosong

    before = len(df)

    df = df.dropna(
        subset=[
            "latitude",
            "longitude",
            "acq_date",
            "confidence",
            "type",
            "frp"
        ]
    ).copy()

    record_step(
        "Missing critical values",
        before,
        len(df)
    )

    # Validasi koordinat global

    before = len(df)

    df = df[
        df["latitude"].between(-90, 90)
        & df["longitude"].between(-180, 180)
    ].copy()

    record_step(
        "Invalid coordinates",
        before,
        len(df)
    )

    # Validasi periode pengamatan

    before = len(df)

    df = df[
        df["acq_date"].dt.year.between(
            START_YEAR,
            END_YEAR
        )
    ].copy()

    record_step(
        "Invalid observation year",
        before,
        len(df)
    )

    # Memastikan tahun sesuai file sumber

    before = len(df)

    df = df[
        df["acq_date"].dt.year
        == df["source_year"]
    ].copy()

    record_step(
        "Source year mismatch",
        before,
        len(df)
    )

    # Filter confidence nominal dan high

    before = len(df)

    df = df[
        df["confidence"].isin(["n", "h"])
    ].copy()

    record_step(
        "Confidence filtering",
        before,
        len(df)
    )

    # Type 0 = presumed vegetation fire

    before = len(df)

    df = df[df["type"] == 0].copy()

    record_step(
        "Vegetation fire filtering",
        before,
        len(df)
    )

    # Validasi FRP

    before = len(df)

    df = df[
        np.isfinite(df["frp"])
        & (df["frp"] >= 0)
    ].copy()

    record_step(
        "Invalid FRP",
        before,
        len(df)
    )

    # Normalisasi waktu deteksi UTC

    before = len(df)

    acq_time = pd.to_numeric(
        df["acq_time"],
        errors="coerce"
    )

    valid_time = (
        acq_time.notna()
        & acq_time.between(0, 2359)
        & (acq_time % 100 < 60)
        & (acq_time % 1 == 0)
    )

    df = df[valid_time].copy()

    df["acq_time"] = (
        acq_time.loc[df.index]
        .astype(int)
        .astype(str)
        .str.zfill(4)
    )

    record_step(
        "Invalid acquisition time",
        before,
        len(df)
    )

    # Menghapus observasi identik

    before = len(df)

    df = df.drop_duplicates(
        subset=[
            "latitude",
            "longitude",
            "acq_date",
            "acq_time",
            "satellite",
            "instrument"
        ]
    ).copy()

    record_step(
        "Duplicate detections",
        before,
        len(df)
    )

    # ======================================
    # TRANSFORMASI TEMPORAL
    # ======================================

    df["year"] = df["acq_date"].dt.year

    df["month"] = df["acq_date"].dt.month

    df["day"] = df["acq_date"].dt.day

    df["year_month"] = (
        df["acq_date"]
        .dt.to_period("M")
        .astype(str)
    )

    df["is_high_confidence"] = (
        df["confidence"] == "h"
    ).astype(int)

    df = df.sort_values(
        ["acq_date", "acq_time"]
    ).reset_index(drop=True)

    return df, pd.DataFrame(audit)


# ==========================================
# RINGKASAN DATASET
# ==========================================

def generate_summary(df, raw_summary):

    yearly = (
        df.groupby("year")
        .agg(
            hotspot_count=("latitude", "size"),
            high_confidence_count=(
                "is_high_confidence", "sum"
            ),
            mean_frp=("frp", "mean"),
            max_frp=("frp", "max"),
            total_frp=("frp", "sum")
        )
        .reset_index()
    )

    yearly = raw_summary.merge(
        yearly,
        on="year",
        how="left"
    )

    yearly["retention_percent"] = (
        yearly["hotspot_count"]
        / yearly["raw_records"]
        * 100
    ).round(2)

    return yearly


# ==========================================
# MAIN PROGRAM
# ==========================================

def main():

    print("=" * 60)

    print(
        "IGNISGUARD AI - HOTSPOT PREPROCESSING"
    )

    print("=" * 60)

    raw_df, raw_summary = load_hotspot_data()

    total_raw = len(raw_df)

    print(
        f"\nTotal raw records: {total_raw:,}"
    )

    clean_df, audit = clean_hotspot_data(
        raw_df
    )

    del raw_df

    if clean_df.empty:

        raise ValueError(
            "Dataset kosong setelah preprocessing."
        )

    summary = generate_summary(
        clean_df,
        raw_summary
    )

    # Menyimpan dataset utama

    output_file = (
        OUTPUT_DIR / "hotspots_cleaned.parquet"
    )

    clean_df.to_parquet(
        output_file,
        index=False,
        compression="snappy"
    )

    # Menyimpan ringkasan tahunan

    summary.to_csv(
        OUTPUT_DIR / "hotspot_yearly_summary.csv",
        index=False
    )

    # Menyimpan audit preprocessing

    audit.to_csv(
        OUTPUT_DIR / "hotspot_preprocessing_audit.csv",
        index=False
    )

    # Menyimpan sampel untuk pemeriksaan

    clean_df.head(1000).to_csv(
        OUTPUT_DIR / "hotspots_sample.csv",
        index=False
    )

    print("\n" + "=" * 60)
    print("PREPROCESSING SUMMARY")
    print("=" * 60)

    print(f"Raw records: {total_raw:,}")

    print(
        f"Clean records: {len(clean_df):,}"
    )

    print(
        f"Removed records: "
        f"{total_raw - len(clean_df):,}"
    )

    print(
        f"Retention rate: "
        f"{len(clean_df) / total_raw * 100:.2f}%"
    )

    print(
        "\nDate range:",
        clean_df["acq_date"].min(),
        "to",
        clean_df["acq_date"].max()
    )

    print("\nCleaning audit:")

    print(
        audit.to_string(index=False)
    )

    print("\nYearly summary:")

    print(
        summary.to_string(index=False)
    )

    print("\nConfidence distribution:")

    print(
        clean_df["confidence"].value_counts()
    )

    print("\nMissing values:")

    print(clean_df.isna().sum())

    print("\nOutput:", output_file)

    print("\nPROCESS COMPLETED")


if __name__ == "__main__":
    main()
