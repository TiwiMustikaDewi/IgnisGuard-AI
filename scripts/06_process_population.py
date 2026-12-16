
from pathlib import Path
import pandas as pd
import re

# ==========================================
# 1. KONFIGURASI PATH
# ==========================================

BASE_DIR = Path(__file__).resolve().parents[1]

INPUT_DIR = BASE_DIR / "data/raw/population"
OUTPUT_DIR = BASE_DIR / "data/processed"

OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

MALE_FILE = INPUT_DIR / "bps_laki_laki_2025.csv"
FEMALE_FILE = INPUT_DIR / "bps_perempuan_2025.csv"

POPULATION_YEAR = 2025

# ==========================================
# 2. KONFIGURASI KELOMPOK UMUR
# ==========================================

AGE_COLUMNS = [
    "age_0_4",
    "age_5_9",
    "age_10_14",
    "age_15_19",
    "age_20_24",
    "age_25_29",
    "age_30_34",
    "age_35_39",
    "age_40_44",
    "age_45_49",
    "age_50_54",
    "age_55_59",
    "age_60_64",
    "age_65_69",
    "age_70_74",
    "age_75_plus"
]

NUMERIC_COLUMNS = [
    "population_total"
] + AGE_COLUMNS

# ==========================================
# 3. DAFTAR PROVINSI INDONESIA
# ==========================================

PROVINCES = {
    "ACEH",
    "SUMATERA UTARA",
    "SUMATERA BARAT",
    "RIAU",
    "JAMBI",
    "SUMATERA SELATAN",
    "BENGKULU",
    "LAMPUNG",
    "KEPULAUAN BANGKA BELITUNG",
    "KEPULAUAN RIAU",
    "DKI JAKARTA",
    "JAWA BARAT",
    "JAWA TENGAH",
    "DI YOGYAKARTA",
    "JAWA TIMUR",
    "BANTEN",
    "BALI",
    "NUSA TENGGARA BARAT",
    "NUSA TENGGARA TIMUR",
    "KALIMANTAN BARAT",
    "KALIMANTAN TENGAH",
    "KALIMANTAN SELATAN",
    "KALIMANTAN TIMUR",
    "KALIMANTAN UTARA",
    "SULAWESI UTARA",
    "SULAWESI TENGAH",
    "SULAWESI SELATAN",
    "SULAWESI TENGGARA",
    "GORONTALO",
    "SULAWESI BARAT",
    "MALUKU",
    "MALUKU UTARA",
    "PAPUA BARAT",
    "PAPUA",
    "PAPUA BARAT DAYA",
    "PAPUA SELATAN",
    "PAPUA TENGAH",
    "PAPUA PEGUNUNGAN"
}

# ==========================================
# 4. NORMALISASI NAMA PROVINSI
# ==========================================

PROVINCE_ALIASES = {
    "KEP BANGKA BELITUNG":
        "KEPULAUAN BANGKA BELITUNG",

    "KEP RIAU":
        "KEPULAUAN RIAU",

    "BANGKA BELITUNG":
        "KEPULAUAN BANGKA BELITUNG",

    "DK JAKARTA":
        "DKI JAKARTA",

    "D K I JAKARTA":
        "DKI JAKARTA",

    "DAERAH KHUSUS IBUKOTA JAKARTA":
        "DKI JAKARTA",

    "DAERAH KHUSUS JAKARTA":
        "DKI JAKARTA",

    "D I YOGYAKARTA":
        "DI YOGYAKARTA",

    "DAERAH ISTIMEWA YOGYAKARTA":
        "DI YOGYAKARTA",

    "YOGYAKARTA":
        "DI YOGYAKARTA",

    "NAD":
        "ACEH",

    "NANGGROE ACEH DARUSSALAM":
        "ACEH",

    "SUMATRA UTARA":
        "SUMATERA UTARA",

    "SUMATRA BARAT":
        "SUMATERA BARAT",

    "SUMATRA SELATAN":
        "SUMATERA SELATAN"
}


def normalize_text(value):

    value = str(value).strip()

    value = re.sub(r"\s+", " ", value)

    return value


def normalize_province(name):

    name = normalize_text(name)

    # Provinsi pada dataset BPS menggunakan
    # huruf kapital. Pertahankan perbedaan
    # antara GORONTALO dan Gorontalo.

    if not name.isupper():
        return None

    normalized = name.replace(".", " ")

    normalized = re.sub(
        r"\s+",
        " ",
        normalized
    ).strip()

    normalized = PROVINCE_ALIASES.get(
        normalized,
        normalized
    )

    if normalized in PROVINCES:
        return normalized

    return None


# ==========================================
# 5. PENYESUAIAN ADMINISTRATIF PAPUA
# ==========================================

PAPUA_MAPPING = {

    "PAPUA BARAT DAYA": [
        "Sorong",
        "Sorong Selatan",
        "Raja Ampat",
        "Tambrauw",
        "Maybrat",
        "Kota Sorong"
    ],

    "PAPUA SELATAN": [
        "Merauke",
        "Boven Digoel",
        "Mappi",
        "Asmat"
    ],

    "PAPUA TENGAH": [
        "Nabire",
        "Paniai",
        "Mimika",
        "Dogiyai",
        "Deiyai",
        "Intan Jaya",
        "Puncak",
        "Puncak Jaya"
    ],

    "PAPUA PEGUNUNGAN": [
        "Nduga",
        "Jayawijaya",
        "Lanny Jaya",
        "Tolikara",
        "Mamberamo Tengah",
        "Yalimo",
        "Yahukimo",
        "Pegunungan Bintang"
    ]
}


def harmonize_papua(districts):

    districts = districts.copy()

    for province, names in PAPUA_MAPPING.items():

        mask = (
            districts["region_name"].isin(names)
            &
            districts["province_name"].isin([
                "PAPUA",
                "PAPUA BARAT",
                province
            ])
        )

        districts.loc[
            mask,
            "province_name"
        ] = province

    return districts


# ==========================================
# 6. MEMBACA DATASET BPS
# ==========================================

def load_population(path, gender):

    if not path.exists():

        raise FileNotFoundError(
            f"File tidak ditemukan: {path}"
        )

    print("\n" + "=" * 60)
    print("DATASET:", gender.upper())
    print("=" * 60)

    # Lewati empat baris metadata BPS

    df = pd.read_csv(
        path,
        skiprows=4,
        header=None,
        dtype=str,
        encoding="utf-8-sig"
    )

    expected_columns = 18

    if len(df.columns) != expected_columns:

        raise ValueError(
            f"Jumlah kolom tidak sesuai: "
            f"{len(df.columns)}"
        )

    df.columns = [
        "region_name",
        "population_total"
    ] + AGE_COLUMNS

    print(
        "Rows after metadata removal:",
        len(df)
    )

    # Membersihkan nama wilayah

    df["region_name"] = (
        df["region_name"]
        .str.strip()
        .str.replace(
            r"\s+",
            " ",
            regex=True
        )
    )

    # Mengubah data penduduk menjadi numerik

    for column in NUMERIC_COLUMNS:

        df[column] = pd.to_numeric(
            df[column],
            errors="coerce"
        )

    # Validasi missing values

    missing = df.isna().sum()

    if missing.sum() > 0:

        invalid = df[
            df.isna().any(axis=1)
        ]

        invalid.to_csv(
            OUTPUT_DIR
            / f"population_invalid_{gender}.csv",
            index=False
        )

        raise ValueError(
            f"Missing atau invalid values:\n{missing}"
        )

    # Validasi angka negatif

    if (df[NUMERIC_COLUMNS] < 0).any().any():

        raise ValueError(
            "Ditemukan nilai populasi negatif"
        )

    # Validasi bilangan bulat

    if (df[NUMERIC_COLUMNS] % 1 != 0).any().any():

        raise ValueError(
            "Ditemukan jumlah penduduk bukan bilangan bulat"
        )

    df[NUMERIC_COLUMNS] = (
        df[NUMERIC_COLUMNS].astype("int64")
    )

    # ======================================
    # 7. MENGAMBIL TOTAL NASIONAL
    # ======================================

    national = df[
        df["region_name"] == "INDONESIA"
    ]

    if len(national) != 1:

        raise ValueError(
            "Baris nasional tidak unik"
        )

    national_total = int(
        national["population_total"].iloc[0]
    )

    print(
        f"National population: {national_total:,}"
    )

    # ======================================
    # 8. MEMISAHKAN PROVINSI DAN KABUPATEN
    # ======================================

    current_province = None

    district_records = []
    province_records = []
    unknown_regions = []

    for index, row in df.iterrows():

        name = row["region_name"]

        # Abaikan baris total nasional

        if name == "INDONESIA":
            continue

        # Identifikasi nama provinsi

        province = normalize_province(name)

        if province is not None:

            current_province = province

            province_records.append({
                "original_name": name,
                "province_name": province,
                "population_total":
                    row["population_total"]
            })

            continue

        # Jangan menebak nama wilayah kapital
        # yang belum dikenali

        if name.isupper():

            unknown_regions.append({
                "row_number": index + 5,
                "region_name": name,
                "previous_province":
                    current_province
            })

            current_province = None

            continue

        if current_province is None:

            unknown_regions.append({
                "row_number": index + 5,
                "region_name": name,
                "previous_province": None
            })

            continue

        record = row.to_dict()

        record["province_name"] = (
            current_province
        )

        district_records.append(record)

    # Simpan hasil identifikasi provinsi

    pd.DataFrame(province_records).to_csv(
        OUTPUT_DIR
        / f"population_provinces_{gender}.csv",
        index=False
    )

    # Laporkan seluruh nama yang tidak dikenali

    if unknown_regions:

        unknown_df = pd.DataFrame(
            unknown_regions
        )

        unknown_df.to_csv(
            OUTPUT_DIR
            / f"population_unknown_{gender}.csv",
            index=False
        )

        print("\nUNKNOWN REGIONS:")

        print(
            unknown_df.to_string(index=False)
        )

        raise ValueError(
            "Terdapat nama wilayah yang belum dikenali. "
            "Periksa file population_unknown."
        )

    districts = pd.DataFrame(
        district_records
    )

    print(
        "District rows before deduplication:",
        len(districts)
    )

    # ======================================
    # 9. HARMONISASI WILAYAH PAPUA
    # ======================================

    districts = harmonize_papua(districts)

    before = len(districts)

    # Simpan baris duplikat untuk audit

    duplicate_rows = districts[
        districts.duplicated(
            keep=False
        )
    ]

    duplicate_rows.to_csv(
        OUTPUT_DIR
        / f"population_duplicates_{gender}.csv",
        index=False
    )

    # Hapus baris yang benar-benar identik

    districts = (
        districts.drop_duplicates()
        .reset_index(drop=True)
    )

    print(
        "Duplicate rows removed:",
        before - len(districts)
    )

    # ======================================
    # 10. VALIDASI IDENTITAS WILAYAH
    # ======================================

    keys = [
        "province_name",
        "region_name"
    ]

    conflicts = districts[
        districts.duplicated(
            keys,
            keep=False
        )
    ]

    if not conflicts.empty:

        conflicts.to_csv(
            OUTPUT_DIR
            / f"population_conflicts_{gender}.csv",
            index=False
        )

        print(
            conflicts.to_string(index=False)
        )

        raise ValueError(
            f"Konflik wilayah pada dataset {gender}"
        )

    # ======================================
    # 11. MENGHITUNG KELOMPOK USIA RENTAN
    # ======================================

    # Anak-anak: usia 0 sampai 14 tahun

    districts["population_children"] = (
        districts[
            [
                "age_0_4",
                "age_5_9",
                "age_10_14"
            ]
        ].sum(axis=1)
    )

    # Lansia: usia 65 tahun ke atas

    districts["population_elderly"] = (
        districts[
            [
                "age_65_69",
                "age_70_74",
                "age_75_plus"
            ]
        ].sum(axis=1)
    )

    # Penduduk usia 15 sampai 64 tahun

    districts["population_working_age"] = (
        districts[
            [
                "age_15_19",
                "age_20_24",
                "age_25_29",
                "age_30_34",
                "age_35_39",
                "age_40_44",
                "age_45_49",
                "age_50_54",
                "age_55_59",
                "age_60_64"
            ]
        ].sum(axis=1)
    )

    # Validasi total kelompok umur

    districts["age_total_difference"] = (
        districts[AGE_COLUMNS].sum(axis=1)
        - districts["population_total"]
    )

    age_mismatches = districts[
        districts["age_total_difference"] != 0
    ]

    if not age_mismatches.empty:

        age_mismatches.to_csv(
            OUTPUT_DIR
            / f"population_age_mismatch_{gender}.csv",
            index=False
        )

    print(
        "Age total mismatches:",
        len(age_mismatches)
    )

    print(
        "Clean district rows:",
        len(districts)
    )

    print(
        "Total provinces:",
        districts["province_name"].nunique()
    )

    district_total = int(
        districts["population_total"].sum()
    )

    print(
        f"District population sum: "
        f"{district_total:,}"
    )

    print(
        "Difference from national total:",
        district_total - national_total
    )

    # Simpan data masing-masing gender

    districts.to_csv(
        OUTPUT_DIR
        / f"population_clean_{gender}_2025.csv",
        index=False
    )

    return districts, national_total


# ==========================================
# 12. MENGGABUNGKAN DATA LAKI-LAKI
#     DAN PEREMPUAN
# ==========================================

def merge_population(male, female):

    columns = [
        "province_name",
        "region_name",
        "population_total",
        "population_children",
        "population_elderly",
        "population_working_age"
    ] + AGE_COLUMNS

    population = male[columns].merge(

        female[columns],

        on=[
            "province_name",
            "region_name"
        ],

        how="outer",

        suffixes=(
            "_male",
            "_female"
        ),

        validate="one_to_one",

        indicator=True
    )

    unmatched = population[
        population["_merge"] != "both"
    ]

    if not unmatched.empty:

        unmatched.to_csv(
            OUTPUT_DIR
            / "population_gender_unmatched.csv",
            index=False
        )

        raise ValueError(
            "Wilayah laki-laki dan perempuan tidak cocok"
        )

    population = population.drop(
        columns="_merge"
    )

    # ======================================
    # 13. TOTAL PENDUDUK
    # ======================================

    population["population_total"] = (
        population["population_total_male"]
        +
        population["population_total_female"]
    )

    population["population_children"] = (
        population["population_children_male"]
        +
        population["population_children_female"]
    )

    population["population_elderly"] = (
        population["population_elderly_male"]
        +
        population["population_elderly_female"]
    )

    population["population_working_age"] = (
        population["population_working_age_male"]
        +
        population["population_working_age_female"]
    )

    # Total penduduk setiap kelompok umur

    for age in AGE_COLUMNS:

        population[age] = (
            population[f"{age}_male"]
            +
            population[f"{age}_female"]
        )

    # ======================================
    # 14. POPULATION VULNERABILITY
    # ======================================

    population["vulnerable_population"] = (
        population["population_children"]
        +
        population["population_elderly"]
    )

    if (population["population_total"] <= 0).any():

        raise ValueError(
            "Total penduduk wilayah tidak valid"
        )

    if (
        population["vulnerable_population"]
        >
        population["population_total"]
    ).any():

        raise ValueError(
            "Jumlah kelompok usia rentan tidak valid"
        )

    population["vulnerable_ratio"] = (
        population["vulnerable_population"]
        /
        population["population_total"]
    )

    population["vulnerable_percentage"] = (
        population["vulnerable_ratio"] * 100
    ).round(2)

    population["children_percentage"] = (
        population["population_children"]
        /
        population["population_total"]
        * 100
    ).round(2)

    population["elderly_percentage"] = (
        population["population_elderly"]
        /
        population["population_total"]
        * 100
    ).round(2)

    population["population_year"] = (
        POPULATION_YEAR
    )

    # ======================================
    # 15. PENYESUAIAN NAMA KOLOM
    # ======================================

    population = population.rename(columns={

        "region_name":
            "district_name",

        "population_total_male":
            "population_male",

        "population_total_female":
            "population_female"
    })

    population = population.sort_values([
        "province_name",
        "district_name"
    ]).reset_index(drop=True)

    return population


# ==========================================
# 16. VALIDASI DATASET FINAL
# ==========================================

def validate_population(
    population,
    male_national,
    female_national
):

    national_total = (
        male_national + female_national
    )

    district_total = int(
        population["population_total"].sum()
    )

    male_total = int(
        population["population_male"].sum()
    )

    female_total = int(
        population["population_female"].sum()
    )

    province_count = (
        population["province_name"].nunique()
    )

    district_count = len(population)

    missing_count = int(
        population.isna().sum().sum()
    )

    duplicate_count = int(
        population.duplicated([
            "province_name",
            "district_name"
        ]).sum()
    )

    age_mismatch_count = int(
        (
            population[AGE_COLUMNS].sum(axis=1)
            != population["population_total"]
        ).sum()
    )

    print("\n" + "=" * 60)
    print("POPULATION VALIDATION")
    print("=" * 60)

    print("Total provinces:", province_count)

    print("Total districts:", district_count)

    print(f"Male population: {male_total:,}")

    print(f"Female population: {female_total:,}")

    print(
        f"National population: {national_total:,}"
    )

    print(
        f"District population: {district_total:,}"
    )

    print(
        "Population difference:",
        district_total - national_total
    )

    print("Missing values:", missing_count)

    print("Duplicate districts:", duplicate_count)

    print(
        "Age total mismatches:",
        age_mismatch_count
    )

    print(
        "Vulnerable population:",
        f"{population['vulnerable_population'].sum():,}"
    )

    # Audit validasi

    checks = [

        {
            "check": "province_count",
            "expected": 38,
            "actual": province_count,
            "passed": province_count == 38
        },

        {
            "check": "district_count",
            "expected": 514,
            "actual": district_count,
            "passed": district_count == 514
        },

        {
            "check": "male_population",
            "expected": male_national,
            "actual": male_total,
            "passed": male_total == male_national
        },

        {
            "check": "female_population",
            "expected": female_national,
            "actual": female_total,
            "passed": female_total == female_national
        },

        {
            "check": "national_population",
            "expected": national_total,
            "actual": district_total,
            "passed": district_total == national_total
        },

        {
            "check": "missing_values",
            "expected": 0,
            "actual": missing_count,
            "passed": missing_count == 0
        },

        {
            "check": "duplicate_districts",
            "expected": 0,
            "actual": duplicate_count,
            "passed": duplicate_count == 0
        },

        {
            "check": "age_total_mismatches",
            "expected": 0,
            "actual": age_mismatch_count,
            "passed": age_mismatch_count == 0
        }
    ]

    audit = pd.DataFrame(checks)

    audit.to_csv(
        OUTPUT_DIR
        / "population_validation_audit.csv",
        index=False
    )

    print("\nVALIDATION AUDIT:")

    print(
        audit.to_string(index=False)
    )

    return bool(audit["passed"].all())


# ==========================================
# 17. MAIN PROGRAM
# ==========================================

def main():

    print("=" * 60)
    print("IGNISGUARD AI - POPULATION PREPROCESSING")
    print("=" * 60)

    # Membaca dataset laki-laki

    male, male_national = load_population(
        MALE_FILE,
        "male"
    )

    # Membaca dataset perempuan

    female, female_national = load_population(
        FEMALE_FILE,
        "female"
    )

    # Menggabungkan dataset

    population = merge_population(
        male,
        female
    )

    # Melakukan validasi

    validation_passed = validate_population(
        population,
        male_national,
        female_national
    )

    # ======================================
    # 18. MENYIMPAN DATASET
    # ======================================

    if validation_passed:

        output_csv = (
            OUTPUT_DIR
            / "population_bps_2025.csv"
        )

        output_parquet = (
            OUTPUT_DIR
            / "population_bps_2025.parquet"
        )

        population.to_csv(
            output_csv,
            index=False
        )

        population.to_parquet(
            output_parquet,
            index=False
        )

    else:

        output_csv = (
            OUTPUT_DIR
            / "population_bps_2025_candidate.csv"
        )

        population.to_csv(
            output_csv,
            index=False
        )

    # ======================================
    # 19. MENAMPILKAN HASIL
    # ======================================

    print("\nSAMPLE POPULATION DATA:")

    sample_columns = [
        "province_name",
        "district_name",
        "population_male",
        "population_female",
        "population_total",
        "population_children",
        "population_elderly",
        "vulnerable_population",
        "vulnerable_percentage"
    ]

    print(
        population[sample_columns]
        .head(10)
        .to_string(index=False)
    )

    print("\nOutput:", output_csv)

    if validation_passed:

        print("\nALL VALIDATION CHECKS PASSED")
        print("PROCESS COMPLETED")

    else:

        print("\nVALIDATION WARNING")
        print(
            "Dataset kandidat tersimpan, "
            "tetapi belum siap diintegrasikan."
        )


if __name__ == "__main__":

    main()
