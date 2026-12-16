
from pathlib import Path
import re
import unicodedata

import pandas as pd


# ==========================================
# 1. PATH CONFIGURATION
# ==========================================

BASE_DIR = Path(__file__).resolve().parents[1]

DATA_DIR = BASE_DIR / "data" / "processed"

BOUNDARY_FILE = (
    DATA_DIR / "indonesia_district_coordinates.csv"
)

POPULATION_FILE = (
    DATA_DIR / "population_bps_2025.csv"
)


# ==========================================
# 2. NORMALIZE DISTRICT NAME
# ==========================================

def normalize_name(value):

    if pd.isna(value):
        return ""

    value = unicodedata.normalize(
        "NFKC",
        str(value)
    )

    value = value.casefold().strip()

    value = re.sub(
        r"[^\w\s]",
        " ",
        value
    )

    value = re.sub(
        r"\s+",
        " ",
        value
    ).strip()

    value = re.sub(
        r"^(kabupaten|kab)\s+",
        "",
        value
    )

    # Prefix Kota dipertahankan agar
    # kabupaten dan kota tidak tertukar.

    return value


# ==========================================
# 3. LOAD DATASETS
# ==========================================

def load_datasets():

    boundaries = pd.read_csv(
        BOUNDARY_FILE,
        dtype={"district_id": str}
    )

    population = pd.read_csv(
        POPULATION_FILE
    )

    boundaries["normalized_name"] = (
        boundaries["district_name"]
        .apply(normalize_name)
    )

    population["normalized_name"] = (
        population["district_name"]
        .apply(normalize_name)
    )

    return boundaries, population


# ==========================================
# 4. INSPECT DUPLICATE NAMES
# ==========================================

def inspect_duplicates(
    boundaries,
    population
):

    boundary_duplicates = boundaries[
        boundaries.duplicated(
            "normalized_name",
            keep=False
        )
    ].sort_values("normalized_name")

    population_duplicates = population[
        population.duplicated(
            "normalized_name",
            keep=False
        )
    ].sort_values("normalized_name")

    print("\n" + "=" * 60)

    print("DUPLICATE BOUNDARY NAMES")

    print("=" * 60)

    if boundary_duplicates.empty:

        print("No duplicate names found.")

    else:

        print(
            boundary_duplicates[
                [
                    "district_id",
                    "district_name",
                    "normalized_name"
                ]
            ].to_string(index=False)
        )

    print("\n" + "=" * 60)

    print("DUPLICATE POPULATION NAMES")

    print("=" * 60)

    if population_duplicates.empty:

        print("No duplicate names found.")

    else:

        print(
            population_duplicates[
                [
                    "province_name",
                    "district_name",
                    "normalized_name"
                ]
            ].to_string(index=False)
        )

    boundary_duplicates.to_csv(
        DATA_DIR / "boundary_duplicate_names.csv",
        index=False
    )

    population_duplicates.to_csv(
        DATA_DIR / "population_duplicate_names.csv",
        index=False
    )

    return (
        boundary_duplicates,
        population_duplicates
    )


# ==========================================
# 5. SAFE EXACT-NAME MATCHING
# ==========================================

def inspect_matching(
    boundaries,
    population
):

    boundary_counts = (
        boundaries["normalized_name"]
        .value_counts()
    )

    population_counts = (
        population["normalized_name"]
        .value_counts()
    )

    boundary_unique = boundaries[
        boundaries["normalized_name"]
        .map(boundary_counts)
        .eq(1)
        &
        boundaries["normalized_name"].ne("")
    ].copy()

    population_unique = population[
        population["normalized_name"]
        .map(population_counts)
        .eq(1)
        &
        population["normalized_name"].ne("")
    ].copy()

    matched = boundary_unique.merge(

        population_unique[
            [
                "normalized_name",
                "province_name",
                "district_name",
                "population_total",
                "population_children",
                "population_elderly",
                "vulnerable_population",
                "vulnerable_percentage"
            ]
        ],

        on="normalized_name",

        how="inner",

        suffixes=("_boundary", "_bps"),

        validate="one_to_one"
    )

    matched["matching_method"] = (
        "unique_normalized_name_candidate"
    )

    matched["verification_status"] = (
        "Pending geographic verification"
    )

    matched_boundary_ids = set(
        matched["district_id"]
    )

    matched_population_names = set(
        matched["normalized_name"]
    )

    unmatched_boundaries = boundaries[
        ~boundaries["district_id"].isin(
            matched_boundary_ids
        )
    ].copy()

    unmatched_population = population[
        ~population["normalized_name"].isin(
            matched_population_names
        )
    ].copy()

    return (
        matched,
        unmatched_boundaries,
        unmatched_population
    )


# ==========================================
# 6. SAVE INSPECTION RESULTS
# ==========================================

def save_results(
    matched,
    unmatched_boundaries,
    unmatched_population
):

    matched.to_csv(
        DATA_DIR / "population_matching_candidates.csv",
        index=False
    )

    unmatched_boundaries.to_csv(
        DATA_DIR / "unmatched_boundaries.csv",
        index=False
    )

    unmatched_population.to_csv(
        DATA_DIR / "unmatched_population.csv",
        index=False
    )


# ==========================================
# 7. MAIN PROGRAM
# ==========================================

def main():

    print("=" * 60)

    print("IGNISGUARD AI - POPULATION MATCHING INSPECTION")

    print("=" * 60)

    boundaries, population = load_datasets()

    print(
        "Boundary features:",
        len(boundaries)
    )

    print(
        "BPS districts:",
        len(population)
    )

    print(
        "BPS provinces:",
        population["province_name"].nunique()
    )

    print(
        "National population:",
        int(population["population_total"].sum())
    )

    inspect_duplicates(
        boundaries,
        population
    )

    (
        matched,
        unmatched_boundaries,
        unmatched_population
    ) = inspect_matching(
        boundaries,
        population
    )

    print("\n" + "=" * 60)

    print("MATCHING INSPECTION SUMMARY")

    print("=" * 60)

    print(
        "Exact-name candidates:",
        len(matched)
    )

    print(
        "Unmatched boundary features:",
        len(unmatched_boundaries)
    )

    print(
        "Unmatched BPS districts:",
        len(unmatched_population)
    )

    print(
        "Boundary candidate coverage:",
        f"{len(matched) / len(boundaries) * 100:.2f}%"
    )

    print(
        "BPS candidate coverage:",
        f"{len(matched) / len(population) * 100:.2f}%"
    )

    print("\n" + "=" * 60)

    print("UNMATCHED BOUNDARY FEATURES")

    print("=" * 60)

    print(
        unmatched_boundaries[
            [
                "district_id",
                "district_name",
                "normalized_name",
                "latitude",
                "longitude"
            ]
        ].to_string(index=False)
    )

    print("\n" + "=" * 60)

    print("UNMATCHED BPS DISTRICTS")

    print("=" * 60)

    print(
        unmatched_population[
            [
                "province_name",
                "district_name",
                "normalized_name",
                "population_total"
            ]
        ].to_string(index=False)
    )

    print("\n" + "=" * 60)

    print("POPULATION COVERAGE")

    print("=" * 60)

    candidate_population = int(
        matched["population_total"].sum()
    )

    national_population = int(
        population["population_total"].sum()
    )

    print(
        "Candidate matched population:",
        candidate_population
    )

    print(
        "National population:",
        national_population
    )

    print(
        "Candidate population coverage:",
        f"{candidate_population / national_population * 100:.2f}%"
    )

    save_results(
        matched,
        unmatched_boundaries,
        unmatched_population
    )

    print("\nOutput directory:", DATA_DIR)

    print("NO FUZZY MATCHING APPLIED")

    print("NO POPULATION VALUES IMPUTED")

    print("NO BOUNDARY FEATURES DELETED")

    print("GEOGRAPHIC VERIFICATION REQUIRED")

    print("INSPECTION COMPLETED")


if __name__ == "__main__":

    main()
