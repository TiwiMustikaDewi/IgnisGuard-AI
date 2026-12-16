
from functools import lru_cache

import pandas as pd

from backend.routers.vulnerability import (
    get_matched_population,
    get_population_prediction
)


# ==========================================
# 1. MITIGATION PRIORITY MATRIX
# ==========================================

PRIORITY_MATRIX = {

    ("Low", "Low"): "Low",

    ("Low", "Moderate"): "Low",

    ("Low", "High"): "Moderate",

    ("Moderate", "Low"): "Low",

    ("Moderate", "Moderate"): "Moderate",

    ("Moderate", "High"): "High",

    ("High", "Low"): "Moderate",

    ("High", "Moderate"): "High",

    ("High", "High"): "Critical"
}


PRIORITY_RANK = {

    "Unavailable": 0,

    "Low": 1,

    "Moderate": 2,

    "High": 3,

    "Critical": 4
}


# ==========================================
# 2. MITIGATION RECOMMENDATION RULES
# ==========================================

RECOMMENDATIONS = {

    "Low": {

        "action":
            "Routine Monitoring",

        "urgency":
            "Routine",

        "recommendations": [

            "Maintain routine satellite hotspot monitoring.",

            "Provide public education on wildfire prevention.",

            "Encourage reporting of suspected fire incidents."
        ]
    },

    "Moderate": {

        "action":
            "Enhanced Preparedness",

        "urgency":
            "Increased monitoring",

        "recommendations": [

            "Increase the frequency of hotspot monitoring.",

            "Review local firefighting readiness.",

            "Strengthen community awareness and prevention."
        ]
    },

    "High": {

        "action":
            "Priority Verification",

        "urgency":
            "Priority assessment",

        "recommendations": [

            "Prioritize verification of satellite hotspot detections.",

            "Coordinate preparedness with relevant local agencies.",

            "Prepare communication for vulnerable population groups."
        ]
    },

    "Critical": {

        "action":
            "Priority Mitigation Coordination",

        "urgency":
            "Highest planning priority",

        "recommendations": [

            "Prioritize field verification by authorized agencies.",

            "Review firefighting personnel and resource readiness.",

            "Prepare protection plans for children and elderly residents.",

            "Coordinate official air quality and emergency information."
        ]
    },

    "Unavailable": {

        "action":
            "Additional Data Required",

        "urgency":
            "Data verification",

        "recommendations": [

            "Verify administrative and population data availability.",

            "Continue monitoring the predicted hotspot activity.",

            "Do not assume missing population values are zero."
        ]
    }
}


# ==========================================
# 3. DEMOGRAPHIC THRESHOLDS
# ==========================================

@lru_cache(maxsize=1)
def get_demographic_thresholds():

    df = get_matched_population()

    low_threshold = float(

        df["vulnerable_population"].quantile(
            1 / 3
        )
    )

    high_threshold = float(

        df["vulnerable_population"].quantile(
            2 / 3
        )
    )

    return {

        "low_threshold": low_threshold,

        "high_threshold": high_threshold,

        "method": "National tertiles",

        "indicator": "Vulnerable population count",

        "population_year": 2025,

        "reference_districts": len(df)
    }


# ==========================================
# 4. DEMOGRAPHIC CLASSIFICATION
# ==========================================

def classify_demographic(value):

    if pd.isna(value):

        return "Unavailable"

    thresholds = get_demographic_thresholds()

    if value <= thresholds["low_threshold"]:

        return "Low"

    if value <= thresholds["high_threshold"]:

        return "Moderate"

    return "High"


# ==========================================
# 5. MITIGATION PRIORITY CLASSIFICATION
# ==========================================

def classify_priority(
    predicted_label,
    demographic_class
):

    return PRIORITY_MATRIX.get(

        (
            predicted_label,
            demographic_class
        ),

        "Unavailable"
    )


# ==========================================
# 6. BUILD MITIGATION DATASET
# ==========================================

@lru_cache(maxsize=12)
def build_mitigation_data(month):

    df = get_population_prediction(
        month
    ).copy()

    df["demographic_class"] = (

        df["vulnerable_population"]

        .apply(classify_demographic)
    )

    df["mitigation_priority"] = df.apply(

        lambda row: classify_priority(

            row["predicted_label"],

            row["demographic_class"]
        ),

        axis=1
    )

    df["priority_rank"] = (

        df["mitigation_priority"]

        .map(PRIORITY_RANK)
    )

    df["recommended_action"] = (

        df["mitigation_priority"]

        .map(
            lambda priority:
                RECOMMENDATIONS[priority]["action"]
        )
    )

    df["urgency"] = (

        df["mitigation_priority"]

        .map(
            lambda priority:
                RECOMMENDATIONS[priority]["urgency"]
        )
    )

    df["recommendations"] = (

        df["mitigation_priority"]

        .map(
            lambda priority:
                RECOMMENDATIONS[priority]["recommendations"]
        )
    )

    df = df.sort_values(

        [
            "priority_rank",
            "probability_high",
            "vulnerable_population"
        ],

        ascending=False,

        na_position="last"
    )

    return df


# ==========================================
# 7. PUBLIC DATA ACCESS
# ==========================================

def get_mitigation_data(month):

    return build_mitigation_data(
        month
    ).copy()


# ==========================================
# 8. METHODOLOGY INFORMATION
# ==========================================

def get_mitigation_methodology():

    return {

        "method":
            "Rule-based mitigation priority matrix",

        "hazard_indicator":
            "XGBoost predicted hotspot activity class",

        "demographic_indicator":
            "Number of residents in vulnerable age groups",

        "demographic_thresholds":
            get_demographic_thresholds(),

        "priority_categories": [

            "Low",

            "Moderate",

            "High",

            "Critical",

            "Unavailable"
        ],

        "priority_matrix": [

            {

                "predicted_activity": hazard,

                "demographic_class": demographic,

                "mitigation_priority": priority
            }

            for (
                hazard,
                demographic
            ), priority in PRIORITY_MATRIX.items()
        ],

        "limitations": [

            "Historical evaluation for 2025 only.",

            "Hotspot detections do not confirm wildfire incidents.",

            "Population counts do not measure actual exposure.",

            "Demographic classes are relative to the national dataset.",

            "Priority rules are developer-defined heuristics.",

            "Recommendations are planning support, not emergency orders."
        ]
    }
