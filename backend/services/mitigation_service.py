from __future__ import annotations

from functools import lru_cache

import numpy as np
import pandas as pd

from backend.services.data_service import (
    ensure_fresh_caches,
    filter_prediction_data,
    get_boundary_population_data,
    get_matched_population_data,
    register_cache,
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
    ("High", "High"): "Critical",
}


PRIORITY_RANK = {
    "Unavailable": 0,
    "Low": 1,
    "Moderate": 2,
    "High": 3,
    "Critical": 4,
}


# ==========================================
# 2. MITIGATION RECOMMENDATION RULES
# ==========================================

RECOMMENDATIONS = {
    "Low": {
        "action": "Pemantauan Rutin Wilayah",
        "urgency": "Pemantauan berkala",
        "recommendations": [
            "Pertahankan pemantauan rutin titik panas satelit VIIRS secara berkala.",
            "Lanjutkan edukasi pencegahan pembakaran lahan kepada masyarakat setempat.",
            "Dorong partisipasi warga untuk segera melapor jika muncul kepulan asap atau api dini.",
        ],
    },
    "Moderate": {
        "action": "Peningkatan Kesiapsiagaan",
        "urgency": "Kesiapsiagaan menengah",
        "recommendations": [
            "Tingkatkan frekuensi pemantauan titik panas dan kondisi kekeringan harian.",
            "Periksa kesiapan tim pemadam lokal, sekat bakar, dan sumber air lapangan.",
            "Perkuat sosialisasi bahaya kebakaran lahan kepada kelompok tani dan desa rawan.",
        ],
    },
    "High": {
        "action": "Verifikasi Lapangan Prioritas",
        "urgency": "Penilaian prioritas tinggi",
        "recommendations": [
            "Prioritaskan verifikasi darat terhadap klaster deteksi titik panas satelit.",
            "Koordinasikan kesiapsiagaan dini dengan BPBD, Manggala Agni, dan instansi terkait.",
            "Siapkan informasi kewaspadaan kualitas udara bagi kelompok penduduk rentan.",
        ],
    },
    "Critical": {
        "action": "Koordinasi Mitigasi Prioritas Utama",
        "urgency": "Prioritas perencanaan tertinggi",
        "recommendations": [
            "Prioritaskan verifikasi lapangan segera oleh petugas dan otoritas berwenang.",
            "Pastikan kesiapan penuh personel pemadam, peralatan lapangan, dan posko siaga.",
            "Siapkan langkah perlindungan kesehatan bagi anak-anak dan lansia (kelompok rentan).",
            "Koordinasikan rilis informasi kualitas udara dan himbauan resmi daerah.",
        ],
    },
    "Unavailable": {
        "action": "Perlu Verifikasi Data Tambahan",
        "urgency": "Verifikasi kelengkapan data",
        "recommendations": [
            "Verifikasi padanan data kependudukan administratif BPS untuk poligon ini.",
            "Tetap pantau aktivitas titik panas satelit di wilayah non-administratif terkait.",
            "Jangan menganggap data kependudukan yang belum tersedia sebagai bernilai nol.",
        ],
    },
}

_ACTION_MAP = {k: v["action"] for k, v in RECOMMENDATIONS.items()}
_URGENCY_MAP = {k: v["urgency"] for k, v in RECOMMENDATIONS.items()}
_RECOMMENDATIONS_MAP = {k: v["recommendations"] for k, v in RECOMMENDATIONS.items()}

_POP_MERGE_COLUMNS = [
    "district_id",
    "province_name",
    "population_total",
    "population_children",
    "population_elderly",
    "vulnerable_population",
    "vulnerable_percentage",
    "population_matched",
]


# ==========================================
# 3. DEMOGRAPHIC THRESHOLDS
# ==========================================

@register_cache
@lru_cache(maxsize=1)
def get_demographic_thresholds():
    df = get_matched_population_data()
    low_threshold = float(df["vulnerable_population"].quantile(1 / 3))
    high_threshold = float(df["vulnerable_population"].quantile(2 / 3))
    return {
        "low_threshold": low_threshold,
        "high_threshold": high_threshold,
        "method": "Kuantil tertil nasional",
        "indicator": "Jumlah penduduk kelompok usia rentan",
        "population_year": 2025,
        "reference_districts": len(df),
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

def classify_priority(predicted_label, demographic_class):
    return PRIORITY_MATRIX.get((predicted_label, demographic_class), "Unavailable")


# ==========================================
# 6. INTEGRATE PREDICTION AND POPULATION
# ==========================================

@register_cache
@lru_cache(maxsize=12)
def get_population_prediction_cached(month: int) -> pd.DataFrame:
    ensure_fresh_caches()
    predictions = filter_prediction_data(month=month)
    if "province_name" in predictions.columns:
        predictions = predictions.drop(columns=["province_name"])
    population = get_boundary_population_data()[_POP_MERGE_COLUMNS]
    return predictions.merge(
        population,
        on="district_id",
        how="left",
        validate="one_to_one",
    )


# ==========================================
# 7. BUILD MITIGATION DATASET (VECTORIZED)
# ==========================================

@register_cache
@lru_cache(maxsize=12)
def build_mitigation_data(month: int) -> pd.DataFrame:
    ensure_fresh_caches()
    df = get_population_prediction_cached(month).copy()
    thresholds = get_demographic_thresholds()
    vuln = df["vulnerable_population"]

    df["demographic_class"] = np.select(
        [
            vuln.isna(),
            vuln <= thresholds["low_threshold"],
            vuln <= thresholds["high_threshold"],
        ],
        ["Unavailable", "Low", "Moderate"],
        default="High",
    )

    df["mitigation_priority"] = [
        PRIORITY_MATRIX.get((pred_lbl, demo_cls), "Unavailable")
        for pred_lbl, demo_cls in zip(df["predicted_label"], df["demographic_class"])
    ]

    df["priority_rank"] = df["mitigation_priority"].map(PRIORITY_RANK)
    df["recommended_action"] = df["mitigation_priority"].map(_ACTION_MAP)
    df["urgency"] = df["mitigation_priority"].map(_URGENCY_MAP)
    df["recommendations"] = df["mitigation_priority"].map(_RECOMMENDATIONS_MAP)

    df = df.sort_values(
        ["priority_rank", "probability_high", "vulnerable_population"],
        ascending=False,
        na_position="last",
    )

    return df


# ==========================================
# 8. PUBLIC DATA ACCESS
# ==========================================

def get_mitigation_data(month: int) -> pd.DataFrame:
    ensure_fresh_caches()
    return build_mitigation_data(month)


# ==========================================
# 9. METHODOLOGY INFORMATION
# ==========================================

def get_mitigation_methodology():
    return {
        "method": "Matriks prioritas mitigasi berbasis aturan",
        "hazard_indicator": "Kelas prediksi aktivitas hotspot model XGBoost",
        "demographic_indicator": "Jumlah penduduk kelompok usia rentan (anak & lansia)",
        "demographic_thresholds": get_demographic_thresholds(),
        "priority_categories": ["Low", "Moderate", "High", "Critical", "Unavailable"],
        "priority_matrix": [
            {
                "predicted_activity": hazard,
                "demographic_class": demographic,
                "mitigation_priority": priority,
            }
            for (hazard, demographic), priority in PRIORITY_MATRIX.items()
        ],
        "limitations": [
            "Evaluasi historis hanya mencakup tahun uji 2025.",
            "Deteksi titik panas satelit belum tentu mengonfirmasi kebakaran di lapangan.",
            "Jumlah penduduk merupakan indikator kerentanan wilayah, bukan jumlah warga terpapar asap langsung.",
            "Kelas demografi bersifat relatif terhadap sebaran kabupaten/kota di Indonesia.",
            "Aturan prioritas bersifat heuristik pendukung keputusan, bukan perintah darurat resmi.",
        ],
    }
