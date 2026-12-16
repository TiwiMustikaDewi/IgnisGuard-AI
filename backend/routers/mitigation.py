
from copy import deepcopy
from typing import Optional, Literal

from fastapi import APIRouter, Query, HTTPException

from backend.services.data_service import (
    get_boundaries,
    dataframe_to_records
)

from backend.services.mitigation_service import (
    get_mitigation_data,
    get_mitigation_methodology,
    get_demographic_thresholds,
    RECOMMENDATIONS
)


router = APIRouter(

    prefix="/api/mitigation",

    tags=["Mitigation Intelligence"]
)


# ==========================================
# 1. RESPONSE COLUMNS
# ==========================================

RESPONSE_COLUMNS = [

    "district_id",

    "district_name",

    "province_name",

    "latitude",

    "longitude",

    "target_year",

    "target_month",

    "predicted_class",

    "predicted_label",

    "probability_high",

    "population_matched",

    "population_total",

    "population_children",

    "population_elderly",

    "vulnerable_population",

    "vulnerable_percentage",

    "demographic_class",

    "mitigation_priority",

    "priority_rank",

    "recommended_action",

    "urgency",

    "recommendations"
]


# ==========================================
# 2. MITIGATION SUMMARY
# ==========================================

@router.get("/summary")
def mitigation_summary(

    month: int = Query(
        default=9,
        ge=1,
        le=12
    )

):

    df = get_mitigation_data(month)

    counts = (

        df["mitigation_priority"]

        .value_counts()

        .to_dict()
    )

    critical = df[
        df["mitigation_priority"] == "Critical"
    ]

    high = df[
        df["mitigation_priority"] == "High"
    ]

    priority_regions = df[
        df["mitigation_priority"].isin(
            ["High", "Critical"]
        )
    ]

    return {

        "year": 2025,

        "month": month,

        "mode": "Historical evaluation",

        "total_features": len(df),

        "matched_districts": int(
            df["population_matched"].sum()
        ),

        "low_priority": int(
            counts.get("Low", 0)
        ),

        "moderate_priority": int(
            counts.get("Moderate", 0)
        ),

        "high_priority": int(
            counts.get("High", 0)
        ),

        "critical_priority": int(
            counts.get("Critical", 0)
        ),

        "unavailable_priority": int(
            counts.get("Unavailable", 0)
        ),

        "critical_population": int(
            critical["population_total"].sum()
        ),

        "critical_vulnerable_population": int(
            critical["vulnerable_population"].sum()
        ),

        "high_priority_population": int(
            high["population_total"].sum()
        ),

        "priority_population": int(
            priority_regions["population_total"].sum()
        ),

        "priority_vulnerable_population": int(
            priority_regions["vulnerable_population"].sum()
        ),

        "demographic_thresholds":
            get_demographic_thresholds(),

        "interpretation":
            "Administrative population-based planning priority, "
            "not measured wildfire exposure."
    }


# ==========================================
# 3. PRIORITY DISTRIBUTION
# ==========================================

@router.get("/distribution")
def mitigation_distribution(

    month: int = Query(
        default=9,
        ge=1,
        le=12
    )

):

    df = get_mitigation_data(month)

    result = []

    categories = [

        "Low",

        "Moderate",

        "High",

        "Critical",

        "Unavailable"
    ]

    for category in categories:

        group = df[
            df["mitigation_priority"] == category
        ]

        result.append({

            "priority": category,

            "district_count": len(group),

            "population_total": (

                None

                if category == "Unavailable"

                else int(
                    group["population_total"].sum()
                )
            ),

            "vulnerable_population": (

                None

                if category == "Unavailable"

                else int(
                    group["vulnerable_population"].sum()
                )
            )
        })

    return result


# ==========================================
# 4. PRIORITY DISTRICT LIST
# ==========================================

@router.get("/districts")
def mitigation_districts(

    month: int = Query(
        default=9,
        ge=1,
        le=12
    ),

    priority: Optional[Literal[
        "Low",
        "Moderate",
        "High",
        "Critical",
        "Unavailable"
    ]] = None,

    province: Optional[str] = None,

    limit: int = Query(
        default=50,
        ge=1,
        le=519
    )

):

    df = get_mitigation_data(month)

    if priority is not None:

        df = df[
            df["mitigation_priority"] == priority
        ]

    if province is not None:

        df = df[

            df["province_name"]

            .fillna("")

            .str.casefold()

            == province.casefold()
        ]

    result = df[
        RESPONSE_COLUMNS
    ].head(limit)

    return dataframe_to_records(result)


# ==========================================
# 5. DISTRICT RECOMMENDATION DETAIL
# ==========================================

@router.get("/district/{district_id}")
def mitigation_district_detail(

    district_id: str,

    month: int = Query(
        default=9,
        ge=1,
        le=12
    )

):

    df = get_mitigation_data(month)

    result = df[
        df["district_id"].astype(str)
        == district_id
    ]

    if result.empty:

        raise HTTPException(

            status_code=404,

            detail="District not found"
        )

    records = dataframe_to_records(
        result[RESPONSE_COLUMNS]
    )

    return records[0]


# ==========================================
# 6. MITIGATION MAP
# ==========================================

@router.get("/map")
def mitigation_map(

    month: int = Query(
        default=9,
        ge=1,
        le=12
    )

):

    df = get_mitigation_data(month)

    records = dataframe_to_records(
        df[RESPONSE_COLUMNS]
    )

    lookup = {

        str(row["district_id"]): row

        for row in records
    }

    geojson = deepcopy(
        get_boundaries()
    )

    matched = 0

    population_matched = 0

    for feature in geojson["features"]:

        properties = feature["properties"]

        district_id = str(
            properties.get("shapeID")
        )

        record = lookup.get(district_id)

        if record is not None:

            properties.update(record)

            matched += 1

            if record["population_matched"]:

                population_matched += 1

        else:

            properties["mitigation_priority"] = (
                "Unavailable"
            )

            properties["population_total"] = None

            properties["population_matched"] = False

    geojson["metadata"] = {

        "year": 2025,

        "month": month,

        "mode": "Historical evaluation",

        "matched_features": matched,

        "population_matched_features":
            population_matched,

        "total_features": len(
            geojson["features"]
        ),

        "method":
            "Rule-based mitigation priority matrix"
    }

    return geojson


# ==========================================
# 7. RECOMMENDATION CATALOG
# ==========================================

@router.get("/recommendations")
def recommendation_catalog():

    return [

        {

            "priority": priority,

            **details
        }

        for priority, details
        in RECOMMENDATIONS.items()
    ]


# ==========================================
# 8. METHODOLOGY
# ==========================================

@router.get("/methodology")
def mitigation_methodology():

    return get_mitigation_methodology()
