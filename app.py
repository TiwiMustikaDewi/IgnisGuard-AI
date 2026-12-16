import os

import gradio as gr
import uvicorn

from backend.main import app as fastapi_app
from backend.services.data_service import warmup_data_cache
from backend.services.mitigation_service import (
    build_mitigation_data,
    get_demographic_thresholds,
)

# Pastikan cache data siap sebelum server mulai melayani request
warmup_data_cache()
get_demographic_thresholds()
build_mitigation_data(9)

# Hapus route JSON "/" bawaan agar Gradio UI bisa dipasang pada "/" untuk Hugging Face Spaces
fastapi_app.router.routes = [
    route
    for route in fastapi_app.router.routes
    if getattr(route, "path", None) != "/"
]

with gr.Blocks(title="IgnisGuard AI — Backend API") as demo:
    gr.Markdown(
        """
        # IgnisGuard AI — Backend API Service
        Server analitik karhutla Indonesia (**FastAPI + XGBoost Evaluation + NASA FIRMS/POWER + BPS 2025**) sedang aktif.

        - Health Check: [`/api/health`](/api/health)
        - Dokumentasi Interaktif: [`/docs`](/docs)
        """
    )

demo.queue()
app = gr.mount_gradio_app(fastapi_app, demo, path="/")

if __name__ == "__main__":
    port = int(os.environ.get("PORT", "7860"))
    uvicorn.run(app, host="0.0.0.0", port=port)
