import os
import gradio as gr
import uvicorn

from backend.main import app as fastapi_app

with gr.Blocks(title="IgnisGuard AI — Backend API") as demo:
    gr.Markdown(
        "# IgnisGuard AI — Spatiotemporal Wildfire Analytics API\n"
        "Backend FastAPI aktif dan siap melayani dashboard frontend.\n\n"
        "- Health check: `/api/health`\n"
        "- Dokumentasi interaktif: `/docs`"
    )

# Mount Gradio di /ui agar /, /docs, dan seluruh endpoint /api/* tetap berjalan di FastAPI
app = gr.mount_gradio_app(fastapi_app, demo, path="/ui")

if __name__ == "__main__":
    port = int(os.getenv("PORT", "7860"))
    uvicorn.run(app, host="0.0.0.0", port=port)
