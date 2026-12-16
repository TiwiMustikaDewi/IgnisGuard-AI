
from pathlib import Path
import pandas as pd

# ==========================================
# KONFIGURASI PATH
# ==========================================

BASE_DIR = Path(__file__).resolve().parents[1]

INPUT_DIR = BASE_DIR / "data/raw/population"
OUTPUT_DIR = BASE_DIR / "data/processed"

OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

FILES = [
    "bps_laki_laki_2025.csv",
    "bps_perempuan_2025.csv"
]

# ==========================================
# PEMERIKSAAN DATASET
# ==========================================

def inspect_file(filename):

    path = INPUT_DIR / filename

    if not path.exists():
        raise FileNotFoundError(
            f"File tidak ditemukan: {path}"
        )

    print("\n" + "=" * 60)
    print("FILE:", filename)
    print("=" * 60)

    # 1. Melihat struktur file asli

    print("\nRAW FILE PREVIEW:")

    with open(
        path,
        "r",
        encoding="utf-8-sig",
        errors="replace"
    ) as file:

        for i in range(8):

            line = file.readline()

            if not line:
                break

            print(f"Line {i + 1}: {line.strip()}")

    # 2. Membaca dataset CSV

    df = pd.read_csv(
        path,
        sep=None,
        engine="python",
        dtype=str,
        encoding="utf-8-sig"
    )

    # 3. Memeriksa ukuran dataset

    print("\nDATASET SHAPE:")

    print("Total rows:", len(df))
    print("Total columns:", len(df.columns))

    # 4. Memeriksa nama kolom

    print("\nCOLUMN NAMES:")

    for i, column in enumerate(df.columns):
        print(i, repr(column))

    # 5. Memeriksa sampel awal

    print("\nFIRST 12 ROWS:")

    print(
        df.head(12).to_string(index=False)
    )

    # 6. Memeriksa sampel akhir

    print("\nLAST 12 ROWS:")

    print(
        df.tail(12).to_string(index=False)
    )

    # 7. Memeriksa missing values

    print("\nMISSING VALUES:")

    print(df.isna().sum())

    # 8. Memeriksa duplikasi nama wilayah

    first_column = df.columns[0]

    names = (
        df[first_column]
        .str.strip()
        .str.upper()
    )

    duplicates = df[
        names.duplicated(keep=False)
    ]

    print("\nDUPLICATE REGION NAMES:")

    print(
        duplicates[[first_column]]
        .to_string(index=False)
    )

    print(
        "\nTotal rows with duplicate names:",
        len(duplicates)
    )

    # 9. Memeriksa duplikasi seluruh baris

    print(
        "\nExact duplicate rows:",
        df.duplicated().sum()
    )

    # 10. Menyimpan daftar nama wilayah

    region_list = pd.DataFrame({
        "row_number": range(1, len(df) + 1),
        "region_name": df[first_column]
    })

    output_file = (
        OUTPUT_DIR
        / f"inspection_{path.stem}.csv"
    )

    region_list.to_csv(
        output_file,
        index=False
    )

    print("\nInspection output:", output_file)


# ==========================================
# MAIN PROGRAM
# ==========================================

def main():

    print("=" * 60)
    print("IGNISGUARD AI - POPULATION INSPECTION")
    print("=" * 60)

    for filename in FILES:
        inspect_file(filename)

    print("\nINSPECTION COMPLETED")


if __name__ == "__main__":
    main()
