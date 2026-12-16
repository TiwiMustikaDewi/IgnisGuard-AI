# Backend Dockerfile — siap untuk Hugging Face Spaces (port 7860), Render Docker, Railway, & Docker Desktop
FROM python:3.10-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PORT=7860

WORKDIR /app

# Install dependensi Python
COPY backend/requirements.txt ./backend/requirements.txt
RUN pip install --no-cache-dir --upgrade pip \
    && pip install --no-cache-dir -r backend/requirements.txt

# Salin kode backend
COPY backend ./backend

# Salin hanya 10 file data runtime yang dipakai server (~5,7 MB total)
COPY data/processed/ignisguard_master_dataset.parquet ./data/processed/
COPY data/processed/population_boundary_matched.parquet ./data/processed/
COPY data/processed/population_bps_2025.csv ./data/processed/
COPY data/processed/enso_monthly_2018_2025.csv ./data/processed/
COPY data/processed/indonesia_boundaries_optimized.geojson ./data/processed/

COPY machine-learning/evaluation/best_model_test_predictions.parquet ./machine-learning/evaluation/
COPY machine-learning/evaluation/model_evaluation_summary.json ./machine-learning/evaluation/
COPY machine-learning/evaluation/xgboost_feature_importance.csv ./machine-learning/evaluation/
COPY machine-learning/evaluation/xgboost_roc_curve.csv ./machine-learning/evaluation/
COPY machine-learning/evaluation/xgboost_pr_curve.csv ./machine-learning/evaluation/

# Jalankan sebagai non-root user (wajib/disarankan di Hugging Face Spaces)
RUN useradd -m -u 1000 appuser && chown -R appuser:appuser /app
USER appuser

EXPOSE 7860

CMD ["sh", "-c", "uvicorn backend.main:app --host 0.0.0.0 --port ${PORT:-7860}"]
