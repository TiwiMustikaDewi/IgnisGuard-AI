
from pathlib import Path
import argparse
import time
import json
import calendar
import requests
import pandas as pd

from tqdm import tqdm
from requests.adapters import HTTPAdapter
from urllib3.util.retry import Retry

# ==========================================
# KONFIGURASI PATH
# ==========================================

BASE_DIR = Path(__file__).resolve().parents[1]

INPUT_FILE = (
    BASE_DIR / "data/processed"
    / "indonesia_district_coordinates.csv"
)

CACHE_DIR = BASE_DIR / "data/raw/climate/cache"
OUTPUT_DIR = BASE_DIR / "data/processed"

CACHE_DIR.mkdir(parents=True, exist_ok=True)
OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

# ==========================================
# KONFIGURASI NASA POWER API
# ==========================================

API_URL = (
    "https://power.larc.nasa.gov"
    "/api/temporal/monthly/point"
)

START_YEAR = 2018
END_YEAR = 2025

PARAMETERS = [
    "T2M",
    "T2M_MAX",
    "T2M_MIN",
    "RH2M",
    "PRECTOTCORR",
    "WS10M",
    "GWETTOP",
    "GWETROOT"
]

# ==========================================
# HTTP SESSION DAN RETRY
# ==========================================

session = requests.Session()

retry = Retry(
    total=3,
    backoff_factor=2,
    status_forcelist=[429, 500, 502, 503, 504],
    allowed_methods=["GET"],
    respect_retry_after_header=True
)

session.mount(
    "https://",
    HTTPAdapter(max_retries=retry)
)

# ==========================================
# PENGAMBILAN DATA
# ==========================================

def fetch_climate(row):

    district_id = str(row["district_id"])

    cache_file = CACHE_DIR / (
        f"{district_id}_{START_YEAR}_{END_YEAR}_v1.json"
    )

    if cache_file.exists():
        with open(cache_file, "r", encoding="utf-8") as f:
            return json.load(f)

    params = {
        "parameters": ",".join(PARAMETERS),
        "community": "AG",
        "longitude": row["longitude"],
        "latitude": row["latitude"],
        "start": START_YEAR,
        "end": END_YEAR,
        "format": "JSON"
    }

    response = session.get(
        API_URL,
        params=params,
        timeout=90
    )

    response.raise_for_status()

    data = response.json()

    if "parameter" not in data.get("properties", {}):
        raise ValueError("Respons API tidak valid")

    climate = data["properties"]["parameter"]

    if not all(p in climate for p in PARAMETERS):
        raise ValueError("Parameter API tidak lengkap")

    temp_file = cache_file.with_suffix(".tmp")

    with open(temp_file, "w", encoding="utf-8") as f:
        json.dump(data, f)

    temp_file.replace(cache_file)

    time.sleep(1)

    return data


# ==========================================
# TRANSFORMASI DATA BULANAN
# ==========================================

def transform_climate(data, row):

    climate = data["properties"]["parameter"]

    records = []

    for year in range(START_YEAR, END_YEAR + 1):

        for month in range(1, 13):

            period = f"{year}{month:02d}"

            record = {
                "district_id": row["district_id"],
                "district_name": row["district_name"],
                "latitude": row["latitude"],
                "longitude": row["longitude"],
                "year": year,
                "month": month
            }

            for parameter in PARAMETERS:

                value = climate.get(
                    parameter, {}
                ).get(period)

                record[parameter] = (
                    None if value == -999 else value
                )

            days = calendar.monthrange(
                year, month
            )[1]

            rainfall = record["PRECTOTCORR"]

            record["rainfall_monthly_mm"] = (
                rainfall * days
                if rainfall is not None
                else None
            )

            records.append(record)

    return records


# ==========================================
# MAIN PROGRAM
# ==========================================

def main():

    parser = argparse.ArgumentParser()

    parser.add_argument(
        "--limit",
        type=int,
        default=None
    )

    args = parser.parse_args()

    districts = pd.read_csv(
        INPUT_FILE,
        dtype={"district_id": str}
    )

    if args.limit is not None:
        districts = districts.head(args.limit)

    print("=" * 60)
    print("IGNISGUARD AI - NASA POWER DATA COLLECTION")
    print("=" * 60)

    print("Total wilayah:", len(districts))
    print("Periode:", START_YEAR, "-", END_YEAR)
    print("Parameter:", len(PARAMETERS))

    all_records = []
    failed_regions = []

    for _, row in tqdm(
        districts.iterrows(),
        total=len(districts),
        desc="Fetching climate data"
    ):

        try:

            data = fetch_climate(row)

            records = transform_climate(data, row)

            all_records.extend(records)

        except Exception as error:

            failed_regions.append({
                "district_id": row["district_id"],
                "district_name": row["district_name"],
                "error": str(error)
            })

            tqdm.write(
                f"FAILED: {row['district_name']} - {error}"
            )

    if not all_records:
        print("Tidak ada data yang berhasil diambil.")
        print(failed_regions[:3])
        return

    df = pd.DataFrame(all_records)

    suffix = "_sample" if args.limit is not None else ""

    output_file = OUTPUT_DIR / (
        f"climate_indonesia_2018_2025{suffix}.csv"
    )

    df.to_csv(output_file, index=False)

    failed_file = OUTPUT_DIR / (
        f"failed_climate_regions{suffix}.csv"
    )

    pd.DataFrame(
        failed_regions,
        columns=[
            "district_id",
            "district_name",
            "error"
        ]
    ).to_csv(failed_file, index=False)

    print("\n" + "=" * 60)
    print("DATA COLLECTION SUMMARY")
    print("=" * 60)

    print("Total wilayah:", len(districts))

    print(
        "Wilayah berhasil:",
        df["district_id"].nunique()
    )

    print("Wilayah gagal:", len(failed_regions))
    print("Total observasi:", len(df))

    print("\nMissing values:")
    print(df.isna().sum())

    print("\nContoh dataset:")
    print(df.head().to_string(index=False))

    print("\nOutput:", output_file)

    print("\nPROCESS COMPLETED")


if __name__ == "__main__":
    main()
