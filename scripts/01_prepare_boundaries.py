
from pathlib import Path
import geopandas as gpd

BASE_DIR = Path(__file__).resolve().parents[1]

INPUT_FILE = (
    BASE_DIR
    / "data/raw/geospatial/geoBoundaries-IDN-ADM2.geojson"
)

OUTPUT_DIR = BASE_DIR / "data/processed"
OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

print("=" * 50)
print("IGNISGUARD AI - BOUNDARY PROCESSING")
print("=" * 50)

# Memeriksa keberadaan dataset
if not INPUT_FILE.exists():
    raise FileNotFoundError(
        f"Dataset tidak ditemukan: {INPUT_FILE}"
    )

# Membaca GeoJSON
gdf = gpd.read_file(INPUT_FILE)

print("\nJumlah fitur wilayah:", len(gdf))
print("Jumlah ID unik:", gdf["shapeID"].nunique())
print("Geometri valid:", gdf.geometry.is_valid.sum())

# Menyeragamkan sistem koordinat
gdf = gdf.to_crs("EPSG:4326")

# Mengambil titik representatif wilayah
points = gdf.geometry.representative_point()

gdf["latitude"] = points.y
gdf["longitude"] = points.x

# Menentukan atribut yang diperlukan
coordinates = gdf[
    [
        "shapeID",
        "shapeName",
        "latitude",
        "longitude"
    ]
].copy()

coordinates = coordinates.rename(columns={
    "shapeID": "district_id",
    "shapeName": "district_name"
})

# Menyimpan hasil ekstraksi
output_file = (
    OUTPUT_DIR / "indonesia_district_coordinates.csv"
)

coordinates.to_csv(output_file, index=False)

print("\nContoh hasil ekstraksi:")
print(coordinates.head(10).to_string(index=False))

print("\nTotal koordinat:", len(coordinates))
print("\nOutput:", output_file)
print("\nPROCESS COMPLETED")
