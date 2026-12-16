from pathlib import Path
import json
import time

import geopandas as gpd

from shapely import make_valid
from shapely.geometry import Polygon, MultiPolygon
from shapely.ops import unary_union
from shapely.validation import explain_validity


BASE_DIR = Path(__file__).resolve().parents[1]

INPUT_FILE = (
    BASE_DIR
    / "data"
    / "raw"
    / "geospatial"
    / "geoBoundaries-IDN-ADM2.geojson"
)

OUTPUT_FILE = (
    BASE_DIR
    / "data"
    / "processed"
    / "indonesia_boundaries_optimized.geojson"
)

TOLERANCE = 0.005


def file_size_mb(path):
    return path.stat().st_size / (1024 ** 2)


def extract_polygons(geometry):

    if geometry is None or geometry.is_empty:
        return []

    if isinstance(geometry, Polygon):
        return [geometry]

    if isinstance(geometry, MultiPolygon):
        return list(geometry.geoms)

    if hasattr(geometry, "geoms"):

        polygons = []

        for part in geometry.geoms:
            polygons.extend(extract_polygons(part))

        return polygons

    return []


def repair_geometry(geometry):

    if geometry is None or geometry.is_empty:
        raise ValueError("Missing or empty geometry.")

    if not geometry.is_valid:
        geometry = make_valid(geometry)

    if (
        geometry.geom_type in ["Polygon", "MultiPolygon"]
        and geometry.is_valid
        and not geometry.is_empty
    ):
        return geometry

    polygons = extract_polygons(geometry)

    if not polygons:
        raise ValueError("No polygon geometry remains.")

    repaired = unary_union(polygons)

    if not repaired.is_valid:
        repaired = make_valid(repaired)

    if (
        repaired.is_empty
        or not repaired.is_valid
        or repaired.geom_type not in ["Polygon", "MultiPolygon"]
    ):
        raise ValueError("Polygon repair failed.")

    return repaired


def main():

    start = time.time()

    print("=" * 65)
    print("IGNISGUARD AI - GEOSPATIAL OPTIMIZATION V2")
    print("=" * 65)

    if not INPUT_FILE.exists():
        raise FileNotFoundError(INPUT_FILE)

    OUTPUT_FILE.parent.mkdir(
        parents=True,
        exist_ok=True
    )

    # STEP 1: READ ORIGINAL DATA

    print("\n[1/7] Reading original GeoJSON...")

    original = gpd.read_file(INPUT_FILE)

    if original.crs is None:
        raise ValueError("Original CRS unavailable.")

    original = original.to_crs("EPSG:4326")

    original_size = file_size_mb(INPUT_FILE)

    print(f"Original features : {len(original)}")
    print(f"Original size     : {original_size:.2f} MB")

    invalid_original = ~original.geometry.is_valid

    print(
        f"Invalid original geometries: "
        f"{invalid_original.sum()}"
    )

    # STEP 2: REPAIR ORIGINAL GEOMETRY

    print("\n[2/7] Repairing original geometries...")

    optimized = original.copy()

    repaired_before = 0

    for index in optimized.index:

        geometry = optimized.at[index, "geometry"]

        if not geometry.is_valid:

            name = optimized.at[index, "shapeName"]

            print(
                f"Repairing {name}: "
                f"{explain_validity(geometry)}"
            )

            optimized.at[index, "geometry"] = (
                repair_geometry(geometry)
            )

            repaired_before += 1

    print(f"Original geometries repaired: {repaired_before}")

    # STEP 3: SIMPLIFICATION

    print("\n[3/7] Simplifying geometries...")

    optimized["geometry"] = (
        optimized.geometry.simplify(
            tolerance=TOLERANCE,
            preserve_topology=True
        )
    )

    print(f"Tolerance: {TOLERANCE} degrees")

    # STEP 4: REPAIR SIMPLIFIED GEOMETRY

    print("\n[4/7] Repairing simplified geometries...")

    repaired_after = 0

    for index in optimized.index:

        geometry = optimized.at[index, "geometry"]

        name = optimized.at[index, "shapeName"]

        if (
            geometry.is_empty
            or not geometry.is_valid
            or geometry.geom_type not in [
                "Polygon",
                "MultiPolygon"
            ]
        ):

            print(f"Repairing simplified geometry: {name}")

            try:

                optimized.at[index, "geometry"] = (
                    repair_geometry(geometry)
                )

            except ValueError:

                print(
                    f"Using repaired original geometry: {name}"
                )

                optimized.at[index, "geometry"] = (
                    repair_geometry(
                        original.at[index, "geometry"]
                    )
                )

            repaired_after += 1

    print(f"Post-simplification repairs: {repaired_after}")

    # STEP 5: FINAL VALIDATION

    print("\n[5/7] Validating optimized geometries...")

    checks = {

        "Feature count preserved":
            len(optimized) == len(original),

        "Expected 519 features":
            len(optimized) == 519,

        "District IDs preserved":
            optimized["shapeID"].tolist()
            == original["shapeID"].tolist(),

        "Unique district IDs":
            optimized["shapeID"].is_unique,

        "District names preserved":
            optimized["shapeName"].tolist()
            == original["shapeName"].tolist(),

        "No empty geometry":
            not optimized.geometry.is_empty.any(),

        "No missing geometry":
            not optimized.geometry.isna().any(),

        "Valid geometries":
            optimized.geometry.is_valid.all(),

        "Polygon geometry preserved":
            optimized.geometry.geom_type.isin(
                ["Polygon", "MultiPolygon"]
            ).all(),
    }

    for name, passed in checks.items():

        status = "PASS" if passed else "FAIL"

        print(f"[{status}] {name}")

    if not all(checks.values()):

        invalid = optimized[
            ~optimized.geometry.is_valid
        ]

        for _, row in invalid.iterrows():

            print(
                row["shapeName"],
                explain_validity(row.geometry)
            )

        raise ValueError("Geometry validation failed.")

    # STEP 6: EXPORT

    print("\n[6/7] Exporting optimized GeoJSON...")

    geojson = json.loads(
        optimized.to_json(drop_id=True)
    )

    with open(
        OUTPUT_FILE,
        "w",
        encoding="utf-8"
    ) as file:

        json.dump(
            geojson,
            file,
            ensure_ascii=False,
            separators=(",", ":"),
            allow_nan=False
        )

    optimized_size = file_size_mb(OUTPUT_FILE)

    reduction = (
        1 - optimized_size / original_size
    ) * 100

    # STEP 7: FINAL REPORT

    print("\n[7/7] Optimization results")

    print("=" * 65)

    print(f"Original size     : {original_size:.2f} MB")
    print(f"Optimized size    : {optimized_size:.2f} MB")
    print(f"Size reduction    : {reduction:.2f}%")
    print(f"Features          : {len(optimized)}")
    print(f"Repairs before    : {repaired_before}")
    print(f"Repairs after     : {repaired_after}")

    print(
        f"Validation        : "
        f"{sum(checks.values())}/{len(checks)} PASS"
    )

    print(
        f"Processing time   : "
        f"{time.time() - start:.2f} seconds"
    )

    print(f"\nOutput: {OUTPUT_FILE}")

    print("\nOPTIMIZATION COMPLETED")


if __name__ == "__main__":
    main()