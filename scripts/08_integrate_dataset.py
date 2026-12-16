
from pathlib import Path
import pandas as pd
import numpy as np

# ==========================================
# 1. KONFIGURASI PATH
# ==========================================

BASE_DIR = Path(__file__).resolve().parents[1]

DATA_DIR = BASE_DIR / "data/processed"

CLIMATE_FILE = (
    DATA_DIR / "climate_indonesia_2018_2025.csv"
)

HOTSPOT_FILE = (
    DATA_DIR / "hotspots_district_monthly.csv"
)

ENSO_FILE = (
    DATA_DIR / "enso_monthly_2018_2025.csv"
)

BOUNDARY_FILE = (
    DATA_DIR / "indonesia_district_coordinates.csv"
)

POPULATION_FILE = (
    DATA_DIR / "population_bps_2025.csv"
)

KEYS = [
    "district_id",
    "year",
    "month"
]

START_YEAR = 2018
END_YEAR = 2025

HOTSPOT_START = pd.Timestamp("2018-04-01")
HOTSPOT_END = pd.Timestamp("2025-12-01")

# ==========================================
# 2. MEMBACA DATASET
# ==========================================

def read_dataset(path, name):

    if not path.exists():
        raise FileNotFoundError(
            f"File tidak ditemukan: {path}"
        )

    df = pd.read_csv(
        path,
        dtype={"district_id": str}
    )

    print(f"\n{name}")
    print("Rows:", len(df))
    print("Columns:", len(df.columns))

    return df


def validate_unique(df, keys, name):

    if df[keys].isna().any().any():
        raise ValueError(
            f"Missing keys pada {name}"
        )

    duplicates = df.duplicated(keys).sum()

    if duplicates > 0:
        raise ValueError(
            f"{name}: {duplicates} duplicate keys"
        )


# ==========================================
# 3. INTEGRASI DATASET UTAMA
# ==========================================

def integrate_dataset():

    climate = read_dataset(
        CLIMATE_FILE,
        "NASA POWER"
    )

    hotspot = read_dataset(
        HOTSPOT_FILE,
        "NASA FIRMS"
    )

    enso = read_dataset(
        ENSO_FILE,
        "NOAA ENSO"
    )

    boundaries = read_dataset(
        BOUNDARY_FILE,
        "GEOBOUNDARIES"
    )

    population = read_dataset(
        POPULATION_FILE,
        "BPS POPULATION"
    )

    # ======================================
    # 4. VALIDASI KUNCI
    # ======================================

    validate_unique(
        climate,
        KEYS,
        "Climate"
    )

    validate_unique(
        hotspot,
        KEYS,
        "Hotspot"
    )

    validate_unique(
        enso,
        ["year", "month"],
        "ENSO"
    )

    validate_unique(
        boundaries,
        ["district_id"],
        "Boundaries"
    )

    validate_unique(
        population,
        ["province_name", "district_name"],
        "Population"
    )

    # ======================================
    # 5. VALIDASI CAKUPAN IKLIM
    # ======================================

    expected_periods = pd.MultiIndex.from_product(
        [
            boundaries["district_id"],
            range(START_YEAR, END_YEAR + 1),
            range(1, 13)
        ],
        names=KEYS
    )

    actual_periods = pd.MultiIndex.from_frame(
        climate[KEYS]
    )

    missing_periods = (
        expected_periods.difference(actual_periods)
    )

    extra_periods = (
        actual_periods.difference(expected_periods)
    )

    if len(missing_periods) or len(extra_periods):

        raise ValueError(
            "Cakupan data iklim tidak sesuai "
            "dengan wilayah dan periode penelitian"
        )

    expected_rows = len(expected_periods)

    print("\nExpected master rows:", expected_rows)

    # Validasi bahwa seluruh hotspot
    # memiliki pasangan wilayah-bulan iklim

    hotspot_keys = pd.MultiIndex.from_frame(
        hotspot[KEYS]
    )

    unmatched_hotspots = (
        hotspot_keys.difference(actual_periods)
    )

    if len(unmatched_hotspots) > 0:

        raise ValueError(
            "Terdapat hotspot tanpa pasangan data iklim"
        )

    # ======================================
    # 6. MENGGABUNGKAN CLIMATE DAN HOTSPOT
    # ======================================

    print("\nIntegrating climate and hotspot...")

    hotspot_columns = hotspot.drop(
        columns=["district_name"],
        errors="ignore"
    )

    master = climate.merge(
        hotspot_columns,
        on=KEYS,
        how="left",
        validate="one_to_one",
        indicator="hotspot_merge"
    )

    master["date"] = pd.to_datetime({
        "year": master["year"],
        "month": master["month"],
        "day": 1
    })

    master["year_month"] = (
        master["date"].dt.strftime("%Y-%m")
    )

    # ======================================
    # 7. STATUS KETERSEDIAAN HOTSPOT
    # ======================================

    master["hotspot_archive_available"] = (
        master["date"].between(
            HOTSPOT_START,
            HOTSPOT_END
        )
    )

    master["hotspot_record_present"] = (
        master["hotspot_merge"] == "both"
    )

    outside_archive = (
        ~master["hotspot_archive_available"]
        & master["hotspot_record_present"]
    )

    if outside_archive.any():

        raise ValueError(
            "Hotspot ditemukan di luar periode arsip"
        )

    available = master[
        "hotspot_archive_available"
    ]

    no_detection = (
        available
        & ~master["hotspot_record_present"]
    )

    # Kolom yang boleh bernilai nol
    # jika tidak ada deteksi tercatat

    zero_fill_columns = [
        "hotspot_count",
        "high_confidence_count",
        "nominal_confidence_count",
        "total_frp",
        "active_fire_days"
    ]

    for column in zero_fill_columns:

        if column not in master.columns:

            raise ValueError(
                f"Kolom hotspot tidak ditemukan: {column}"
            )

        master.loc[
            no_detection,
            column
        ] = 0

    # Mean FRP, max FRP, brightness,
    # dan confidence ratio tetap NaN
    # jika tidak ada deteksi.

    master["hotspot_status"] = np.select(
        [
            ~available,
            master["hotspot_record_present"]
        ],
        [
            "Archive unavailable",
            "Detection recorded"
        ],
        default="No recorded detection"
    )

    master = master.drop(
        columns="hotspot_merge"
    )

    # ======================================
    # 8. INTEGRASI NOAA ENSO
    # ======================================

    print("\nIntegrating NOAA ENSO...")

    enso_columns = [
        "year",
        "month",
        "season",
        "sea_surface_temperature",
        "oni",
        "oni_category",
        "oni_lag_3"
    ]

    master = master.merge(
        enso[enso_columns],
        on=["year", "month"],
        how="left",
        validate="many_to_one"
    )

    if master["oni"].isna().any():

        raise ValueError(
            "Terdapat periode tanpa pasangan ENSO"
        )

    # ======================================
    # 9. VALIDASI HASIL INTEGRASI
    # ======================================

    validate_unique(
        master,
        KEYS,
        "Master dataset"
    )

    if len(master) != expected_rows:

        raise ValueError(
            "Jumlah baris master dataset berubah"
        )

    original_hotspot_count = int(
        hotspot["hotspot_count"].sum()
    )

    integrated_hotspot_count = int(
        master["hotspot_count"].sum()
    )

    if (
        original_hotspot_count
        != integrated_hotspot_count
    ):

        raise ValueError(
            "Jumlah hotspot berubah setelah integrasi"
        )

    if master.loc[
        available, "hotspot_count"
    ].isna().any():

        raise ValueError(
            "Missing hotspot count pada periode arsip"
        )

    if master.loc[
        ~available, "hotspot_count"
    ].notna().any():

        raise ValueError(
            "Periode tanpa arsip memiliki nilai hotspot"
        )

    # Validasi konsistensi confidence

    recorded = master[
        master["hotspot_record_present"]
    ]

    if (
        recorded["high_confidence_count"]
        + recorded["nominal_confidence_count"]
        != recorded["hotspot_count"]
    ).any():

        raise ValueError(
            "Jumlah confidence tidak konsisten"
        )

    # ======================================
    # 10. SORTING DAN PENYIMPANAN
    # ======================================

    master = master.sort_values([
        "district_id",
        "year",
        "month"
    ]).reset_index(drop=True)

    master.to_csv(
        DATA_DIR / "ignisguard_master_dataset.csv",
        index=False
    )

    master.to_parquet(
        DATA_DIR / "ignisguard_master_dataset.parquet",
        index=False
    )

    # ======================================
    # 11. RINGKASAN HOTSPOT BULANAN NASIONAL
    # ======================================

    observed = master[
        master["hotspot_archive_available"]
    ].copy()

    monthly_summary = (
        observed.groupby(
            ["year", "month", "year_month"]
        )
        .agg(
            hotspot_count=(
                "hotspot_count", "sum"
            ),
            high_confidence_count=(
                "high_confidence_count", "sum"
            ),
            total_frp=(
                "total_frp", "sum"
            ),
            districts_with_detections=(
                "hotspot_record_present", "sum"
            ),
            oni=("oni", "first"),
            oni_category=(
                "oni_category", "first"
            )
        )
        .reset_index()
    )

    monthly_summary.to_csv(
        DATA_DIR / "national_monthly_summary.csv",
        index=False
    )

    # ======================================
    # 12. AUDIT INTEGRASI
    # ======================================

    audit = pd.DataFrame([
        {
            "metric": "master_rows",
            "value": len(master)
        },
        {
            "metric": "boundary_features",
            "value": master["district_id"].nunique()
        },
        {
            "metric": "archive_available_rows",
            "value": int(
                master["hotspot_archive_available"].sum()
            )
        },
        {
            "metric": "archive_unavailable_rows",
            "value": int(
                (~master["hotspot_archive_available"]).sum()
            )
        },
        {
            "metric": "rows_with_detections",
            "value": int(
                master["hotspot_record_present"].sum()
            )
        },
        {
            "metric": "rows_without_recorded_detections",
            "value": int(
                (
                    master["hotspot_archive_available"]
                    & ~master["hotspot_record_present"]
                ).sum()
            )
        },
        {
            "metric": "original_hotspot_count",
            "value": original_hotspot_count
        },
        {
            "metric": "integrated_hotspot_count",
            "value": integrated_hotspot_count
        },
        {
            "metric": "duplicate_keys",
            "value": int(
                master.duplicated(KEYS).sum()
            )
        },
        {
            "metric": "population_districts_separate",
            "value": len(population)
        }
    ])

    audit.to_csv(
        DATA_DIR / "integration_audit.csv",
        index=False
    )

    # ======================================
    # 13. HASIL TERMINAL
    # ======================================

    print("\n" + "=" * 60)
    print("MASTER DATASET VALIDATION")
    print("=" * 60)

    print(audit.to_string(index=False))

    print("\nDate range:")

    print(
        master["date"].min(),
        "to",
        master["date"].max()
    )

    print("\nHotspot status:")

    print(
        master["hotspot_status"].value_counts()
    )

    print("\nMissing values:")

    print(master.isna().sum())

    print("\nSample master dataset:")

    sample_columns = [
        "district_name",
        "year_month",
        "hotspot_count",
        "rainfall_monthly_mm",
        "T2M",
        "RH2M",
        "oni",
        "hotspot_status"
    ]

    print(
        master[sample_columns]
        .head(15)
        .to_string(index=False)
    )

    print("\nPopulation dataset retained separately.")
    print("Population boundary matching pending.")

    print("\nOutput directory:", DATA_DIR)

    print("\nALL INTEGRATION CHECKS PASSED")
    print("PROCESS COMPLETED")


# ==========================================
# MAIN PROGRAM
# ==========================================

if __name__ == "__main__":

    print("=" * 60)
    print("IGNISGUARD AI - MASTER DATASET INTEGRATION")
    print("=" * 60)

    integrate_dataset()
