"""@file Viewer-only entrypoint — serves pre-processed transcriptions without Whisper or LLM dependencies.

Usage: uvicorn app.main_viewer:app --port 8102
"""

from fastapi import FastAPI

app = FastAPI(title="Magical Oak Viewer", version="0.1.0")

from app.core.viewer_routes import router as viewer_router
app.include_router(viewer_router)


@app.get("/health")
def health():
    return {"status": "ok", "mode": "viewer-only"}
