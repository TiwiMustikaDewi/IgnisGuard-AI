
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
# 2. EXPLICIT ADMINISTRATIVE MAPPING
# ==========================================

MANUAL_MAPPING = {

    "karang asem": (
        "BALI",
        "karangasem"
    ),

    "kepulauan seribu": (
        "DKI JAKARTA",
        "kep seribu"
    ),

    "kota baru": (
        "KALIMANTAN SELATAN",
        "kotabaru"
    ),

    "mahakam hulu": (
        "KALIMANTAN TIMUR",
        "mahakam ulu"
    ),

    "maluku tenggara barat": (
        "MALUKU",
        "maluku tenggara barat kepulauan tanimbar"
    ),

    "mamuju utara": (
        "SULAWESI BARAT",
        "mamuju utara pasangkayu"
    ),

    "kota makassar": (
        "SULAWESI SELATAN",
        "kota makasar"
    ),

    "toba samosir": (
        "SUMATERA UTARA",
        "toba samosir toba"
    )
}


# Additional features without BPS counterparts

ADDITIONAL_FEATURES = {

    "danau",

    "danau toba",

    "hutan",

    "waduk cirata",

    "wadung kedungombo"
}


# ==========================================
# 3. NORMALIZE DISTRICT NAME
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

    return value


# ==========================================
# 4. LOAD DATASETS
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

    population["population_key"] = (
        population["province_name"]
        + "|"
        + population["normalized_name"]
    )

    if boundaries["district_id"].duplicated().any():

        raise ValueError(
            "Duplicate boundary IDs detected"
        )

    if boundaries["normalized_name"].duplicated().any():

        raise ValueError(
            "Duplicate boundary names detected"
        )

    if population["normalized_name"].duplicated().any():

        raise ValueError(
            "Ambiguous BPS district names detected"
        )

    return boundaries, population


# ==========================================
# 5. MATCH BOUNDARY AND POPULATION
# ==========================================

def match_population(
    boundaries,
    population
):

    population_lookup = population.set_index(
        "normalized_name"
    )

    records = []

    used_population_keys = set()

    for _, boundary in boundaries.iterrows():

        name = boundary["normalized_name"]

        record = boundary.to_dict()

        record["bps_district_name"] = None

        record["province_name"] = None

        record["population_key"] = None

        record["population_matched"] = False

        record["matching_method"] = "unmatched"

        record["matching_status"] = "Unmatched"

        matched_population = None

        # Additional geographic features

        if name in ADDITIONAL_FEATURES:

            record["matching_method"] = (
                "no_bps_counterpart"
            )

            record["matching_status"] = (
                "Population unavailable"
            )

        # Explicit name mapping

        elif name in MANUAL_MAPPING:

            expected_province, target_name = (
                MANUAL_MAPPING[name]
            )

            if target_name not in population_lookup.index:

                raise ValueError(
                    f"Missing BPS alias: {target_name}"
                )

            matched_population = (
                population_lookup.loc[target_name]
            )

            if (
                matched_population["province_name"]
                != expected_province
            ):

                raise ValueError(
                    f"Province mismatch: {name}"
                )

            record["matching_method"] = (
                "explicit_name_alias"
            )

        # Unique normalized name

        elif name in population_lookup.index:

            matched_population = (
                population_lookup.loc[name]
            )

            record["matching_method"] = (
                "exact_normalized_name"
            )

        # Assign population values

        if matched_population is not None:

            population_key = (
                matched_population["population_key"]
            )

            if population_key in used_population_keys:

                raise ValueError(
                    f"Duplicate population assignment: "
                    f"{population_key}"
                )

            used_population_keys.add(
                population_key
            )

            for column, value in (
                matched_population.to_dict().items()
            ):

                if column != "normalized_name":

                    record[column] = value

            record["bps_district_name"] = (
                matched_population["district_name"]
            )

            # Preserve original GeoBoundaries name

            record["district_name"] = (
                boundary["district_name"]
            )

            record["population_matched"] = True

            record["matching_status"] = (
                "Matched by administrative name"
            )

        records.append(record)

    result = pd.DataFrame(records)

    return result


# ==========================================
# 6. VALIDATE MATCHING RESULTS
# ==========================================

def validate_results(
    result,
    population
):

    matched = result[
        result["population_matched"]
    ].copy()

    unmatched = result[
        ~result["population_matched"]
    ].copy()

    expected_population = int(
        population["population_total"].sum()
    )

    actual_population = int(
        matched["population_total"].sum()
    )

    expected_vulnerable = int(
        population["vulnerable_population"].sum()
    )

    actual_vulnerable = int(
        matched["vulnerable_population"].sum()
    )

    population_columns = [

        "population_total",

        "population_male",

        "population_female",

        "population_children",

        "population_elderly",

        "vulnerable_population"
    ]

    checks = {

        "all_boundary_features_preserved":
            len(result) == 519,

        "all_bps_districts_matched":
            len(matched) == 514,

        "five_additional_features_preserved":
            len(unmatched) == 5,

        "expected_unmatched_features":
            set(unmatched["normalized_name"])
            == ADDITIONAL_FEATURES,

        "unique_boundary_ids":
            not result["district_id"].duplicated().any(),

        "unique_population_assignment":
            not matched["population_key"].duplicated().any(),

        "all_bps_population_keys_matched":
            set(matched["population_key"])
            == set(population["population_key"]),

        "national_population_preserved":
            expected_population == actual_population,

        "vulnerable_population_preserved":
            expected_vulnerable == actual_vulnerable,

        "matched_population_complete":
            matched[population_columns]
            .notna().all().all(),

        "unmatched_population_remains_null":
            unmatched[population_columns]
            .isna().all().all(),

        "all_provinces_preserved":
            matched["province_name"].nunique() == 38,

        "gender_total_consistent":
            (
                matched["population_male"]
                + matched["population_female"]
                == matched["population_total"]
            ).all(),

        "vulnerable_age_total_consistent":
            (
                matched["population_children"]
                + matched["population_elderly"]
                == matched["vulnerable_population"]
            ).all()
    }

    audit = pd.DataFrame([

        {
            "check": name,
            "passed": bool(value)
        }

        for name, value in checks.items()
    ])

    audit.to_csv(
        DATA_DIR / "population_boundary_matching_audit.csv",
        index=False
    )

    print("\n" + "=" * 60)

    print("MATCHING VALIDATION")

    print("=" * 60)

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
            "Population matching validation failed"
        )

    return matched, unmatched, audit


# ==========================================
# 7. PROVINCE SUMMARY
# ==========================================

def create_province_summary(matched):

    summary = (
        matched.groupby(
            "province_name",
            as_index=False
        )
        .agg(

            district_count=(
                "district_id",
                "nunique"
            ),

            population_total=(
                "population_total",
                "sum"
            ),

            population_children=(
                "population_children",
                "sum"
            ),

            population_elderly=(
                "population_elderly",
                "sum"
            ),

            vulnerable_population=(
                "vulnerable_population",
                "sum"
            )
        )
    )

    summary["vulnerable_percentage"] = (

        summary["vulnerable_population"]

        / summary["population_total"]

        * 100
    )

    summary = summary.sort_values(
        "population_total",
        ascending=False
    )

    summary.to_csv(
        DATA_DIR / "population_province_summary.csv",
        index=False
    )

    return summary


# ==========================================
# 8. SAVE FINAL DATASET
# ==========================================

def save_outputs(
    result,
    matched,
    unmatched
):

    result.to_csv(
        DATA_DIR / "population_boundary_matched.csv",
        index=False
    )

    result.to_parquet(
        DATA_DIR / "population_boundary_matched.parquet",
        index=False
    )

    matched.to_csv(
        DATA_DIR / "population_matched_districts.csv",
        index=False
    )

    unmatched.to_csv(
        DATA_DIR / "population_unmatched_features.csv",
        index=False
    )

    alias_matches = matched[
        matched["matching_method"]
        == "explicit_name_alias"
    ]

    alias_matches.to_csv(
        DATA_DIR / "population_alias_mapping.csv",
        index=False
    )


# ==========================================
# 9. MAIN PROGRAM
# ==========================================

def main():

    print("=" * 60)

    print(
        "IGNISGUARD AI - POPULATION BOUNDARY MATCHING"
    )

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

    result = match_population(
        boundaries,
        population
    )

    matched, unmatched, audit = validate_results(
        result,
        population
    )

    province_summary = create_province_summary(
        matched
    )

    save_outputs(
        result,
        matched,
        unmatched
    )

    print("\n" + "=" * 60)

    print("MATCHING METHOD DISTRIBUTION")

    print("=" * 60)

    print(
        result["matching_method"]
        .value_counts()
    )

    print("\nEXPLICIT NAME MAPPING:")

    print(
        matched.loc[
            matched["matching_method"]
            == "explicit_name_alias",
            [
                "district_name",
                "bps_district_name",
                "province_name",
                "population_total"
            ]
        ].to_string(index=False)
    )

    print("\nFEATURES WITHOUT POPULATION DATA:")

    print(
        unmatched[
            [
                "district_name",
                "matching_status"
            ]
        ].to_string(index=False)
    )

    national_population = int(
        population["population_total"].sum()
    )

    matched_population = int(
        matched["population_total"].sum()
    )

    vulnerable_population = int(
        matched["vulnerable_population"].sum()
    )

    print("\n" + "=" * 60)

    print("FINAL POPULATION MATCHING REPORT")

    print("=" * 60)

    print(
        "Total boundary features:",
        len(result)
    )

    print(
        "Matched BPS districts:",
        len(matched)
    )

    print(
        "Features without BPS counterparts:",
        len(unmatched)
    )

    print(
        "Matched provinces:",
        matched["province_name"].nunique()
    )

    print(
        "Boundary coverage:",
        f"{len(matched) / len(result) * 100:.2f}%"
    )

    print(
        "BPS district coverage:",
        f"{len(matched) / len(population) * 100:.2f}%"
    )

    print(
        "National population:",
        national_population
    )

    print(
        "Matched population:",
        matched_population
    )

    print(
        "Population difference:",
        national_population - matched_population
    )

    print(
        "Population coverage:",
        f"{matched_population / national_population * 100:.2f}%"
    )

    print(
        "Vulnerable population:",
        vulnerable_population
    )

    print(
        "Vulnerable percentage:",
        f"{vulnerable_population / matched_population * 100:.2f}%"
    )

    print(
        "Validation checks:",
        int(audit["passed"].sum()),
        "/",
        len(audit)
    )

    print("\nOutput directory:", DATA_DIR)

    print("NO FUZZY MATCHING APPLIED")

    print("NO POPULATION VALUES IMPUTED")

    print("NO BOUNDARY FEATURES DELETED")

    print("NO DUPLICATE POPULATION ASSIGNMENTS")

    print("ALL MATCHING CHECKS PASSED")

    print("READY FOR VULNERABILITY API")

    print("PROCESS COMPLETED")


if __name__ == "__main__":

    main()
