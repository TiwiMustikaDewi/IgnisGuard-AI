
from pathlib import Path
import pandas as pd
import geopandas as gpd
import numpy as np

# ==========================================
# KONFIGURASI PATH
# ==========================================

BASE_DIR = Path(__file__).resolve().parents[1]

HOTSPOT_FILE = (
    BASE_DIR / "data/processed"
    / "hotspots_cleaned.parquet"
)

BOUNDARY_FILE = (
    BASE_DIR / "data/raw/geospatial"
    / "geoBoundaries-IDN-ADM2.geojson"
)

OUTPUT_DIR = BASE_DIR / "data/processed"

OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

START_YEAR = 2018
END_YEAR = 2025

# ==========================================
# MEMBACA BATAS ADMINISTRATIF
# ==========================================

def load_boundaries():

    boundaries = gpd.read_file(BOUNDARY_FILE)

    boundaries = boundaries.to_crs("EPSG:4326")

    boundaries = boundaries[
        ["shapeID", "shapeName", "geometry"]
    ].rename(columns={
        "shapeID": "district_id",
        "shapeName": "district_name"
    })

    if not boundaries.geometry.is_valid.all():
        raise ValueError("Geometri wilayah tidak valid")

    if boundaries["district_id"].duplicated().any():
        raise ValueError("District ID tidak unik")

    print("Total boundary features:", len(boundaries))

    return boundaries


# ==========================================
# SPATIAL JOIN
# ==========================================

def spatial_join_year(df, boundaries):

    points = gpd.GeoDataFrame(
        df.copy(),
        geometry=gpd.points_from_xy(
            df["longitude"],
            df["latitude"]
        ),
        crs="EPSG:4326"
    )

    points["point_id"] = np.arange(len(points))

    joined = gpd.sjoin(
        points,
        boundaries,
        how="left",
        predicate="within"
    )

    # Deteksi titik yang cocok dengan
    # lebih dari satu poligon

    matched = joined[
        joined["district_id"].notna()
    ].copy()

    match_counts = (
        matched.groupby("point_id").size()
    )

    ambiguous_ids = match_counts[
        match_counts > 1
    ].index

    ambiguous = matched[
        matched["point_id"].isin(ambiguous_ids)
    ].copy()

    matched = matched[
        ~matched["point_id"].isin(ambiguous_ids)
    ].copy()

    unmatched = joined[
        joined["district_id"].isna()
    ].copy()

    # Mengubah kembali menjadi DataFrame

    def remove_geometry(data):

        return pd.DataFrame(
            data.drop(
                columns=[
                    "geometry",
                    "index_right"
                ],
                errors="ignore"
            )
        )

    return (
        remove_geometry(matched),
        remove_geometry(unmatched),
        remove_geometry(ambiguous)
    )


# ==========================================
# AGREGASI BULANAN
# ==========================================

def aggregate_monthly(df):

    monthly = (
        df.groupby([
            "district_id",
            "district_name",
            "year",
            "month"
        ])
        .agg(
            hotspot_count=("latitude", "size"),
            high_confidence_count=(
                "is_high_confidence", "sum"
            ),
            mean_frp=("frp", "mean"),
            max_frp=("frp", "max"),
            total_frp=("frp", "sum"),
            mean_brightness_i4=(
                "bright_ti4", "mean"
            ),
            active_fire_days=(
                "acq_date", "nunique"
            )
        )
        .reset_index()
    )

    monthly["nominal_confidence_count"] = (
        monthly["hotspot_count"]
        - monthly["high_confidence_count"]
    )

    monthly["high_confidence_ratio"] = (
        monthly["high_confidence_count"]
        / monthly["hotspot_count"]
    )

    return monthly


# ==========================================
# MAIN PROGRAM
# ==========================================

def main():

    print("=" * 60)
    print("IGNISGUARD AI - SPATIAL JOIN")
    print("=" * 60)

    boundaries = load_boundaries()

    monthly_frames = []
    audit_records = []

    joined_dir = OUTPUT_DIR / "hotspots_by_year"
    joined_dir.mkdir(exist_ok=True)

    for year in range(START_YEAR, END_YEAR + 1):

        print(f"\nProcessing year {year}...")

        df = pd.read_parquet(
            HOTSPOT_FILE,
            filters=[("year", "==", year)]
        )

        raw_count = len(df)

        if df.empty:
            raise ValueError(
                f"Data tahun {year} kosong"
            )

        matched, unmatched, ambiguous = (
            spatial_join_year(df, boundaries)
        )

        matched_count = len(matched)

        unmatched_count = (
            unmatched["point_id"].nunique()
        )

        ambiguous_count = (
            ambiguous["point_id"].nunique()
        )

        assert (
            matched_count
            + unmatched_count
            + ambiguous_count
            == raw_count
        ), "Jumlah hasil spatial join tidak konsisten"

        match_rate = (
            matched_count / raw_count * 100
        )

        # Menyimpan hasil spatial join

        matched.to_parquet(
            joined_dir / f"hotspots_{year}.parquet",
            index=False
        )

        if not unmatched.empty:

            unmatched.to_parquet(
                joined_dir / f"unmatched_{year}.parquet",
                index=False
            )

        if not ambiguous.empty:

            ambiguous.to_parquet(
                joined_dir / f"ambiguous_{year}.parquet",
                index=False
            )

        monthly = aggregate_monthly(matched)

        monthly_frames.append(monthly)

        audit_records.append({
            "year": year,
            "input_hotspots": raw_count,
            "matched_hotspots": matched_count,
            "unmatched_hotspots": unmatched_count,
            "ambiguous_hotspots": ambiguous_count,
            "match_rate": round(match_rate, 2)
        })

        print(f"Input       : {raw_count:,}")
        print(f"Matched     : {matched_count:,}")
        print(f"Unmatched   : {unmatched_count:,}")
        print(f"Ambiguous   : {ambiguous_count:,}")
        print(f"Match rate  : {match_rate:.2f}%")

        del df, matched, unmatched, ambiguous

    # ======================================
    # MENGGABUNGKAN HASIL AGREGASI
    # ======================================

    monthly_df = pd.concat(
        monthly_frames,
        ignore_index=True
    )

    monthly_df = monthly_df.sort_values([
        "district_id",
        "year",
        "month"
    ]).reset_index(drop=True)

    audit_df = pd.DataFrame(audit_records)

    # Menyimpan dataset bulanan

    output_file = (
        OUTPUT_DIR
        / "hotspots_district_monthly.csv"
    )

    monthly_df.to_csv(
        output_file,
        index=False
    )

    monthly_df.to_parquet(
        OUTPUT_DIR
        / "hotspots_district_monthly.parquet",
        index=False
    )

    audit_df.to_csv(
        OUTPUT_DIR
        / "spatial_join_audit.csv",
        index=False
    )

    # ======================================
    # RINGKASAN AKHIR
    # ======================================

    total_input = audit_df[
        "input_hotspots"
    ].sum()

    total_matched = audit_df[
        "matched_hotspots"
    ].sum()

    total_unmatched = audit_df[
        "unmatched_hotspots"
    ].sum()

    total_ambiguous = audit_df[
        "ambiguous_hotspots"
    ].sum()

    assert (
        monthly_df["hotspot_count"].sum()
        == total_matched
    ), "Agregasi hotspot tidak konsisten"

    print("\n" + "=" * 60)
    print("SPATIAL JOIN SUMMARY")
    print("=" * 60)

    print(f"Total input     : {total_input:,}")
    print(f"Total matched   : {total_matched:,}")
    print(f"Total unmatched : {total_unmatched:,}")
    print(f"Total ambiguous : {total_ambiguous:,}")

    print(
        f"Overall match rate: "
        f"{total_matched / total_input * 100:.2f}%"
    )

    print(
        "Districts with hotspots:",
        monthly_df["district_id"].nunique()
    )

    print(
        "Monthly observations:",
        len(monthly_df)
    )

    print("\nYearly audit:")
    print(audit_df.to_string(index=False))

    print("\nSample monthly data:")
    print(monthly_df.head(10).to_string(index=False))

    print("\nOutput:", output_file)

    print("\nPROCESS COMPLETED")


if __name__ == "__main__":
    main()
