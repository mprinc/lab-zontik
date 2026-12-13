"""@file Read-only viewer routes: file serving and listing.

These routes are used by both full and viewer-only deployments.
"""

import json
from typing import Any, Dict

from fastapi import APIRouter
from fastapi.responses import FileResponse

from app.core.config import OUTPUT_DIR

router = APIRouter(prefix="/viewer")


@router.get("/files/{file_id}/{filename}")
def serve_file(file_id: str, filename: str):
    """@brief Serve a viewer file (OGG, peaks, manifest) with Range request support.

    @param file_id Transcription ID
    @param filename File to serve (audio.ogg, peaks.json, manifest.json)
    """
    file_path = OUTPUT_DIR / file_id / filename
    if not file_path.is_file():
        return {"error": "File not found"}
    media_types = {
        ".ogg": "audio/ogg",
        ".json": "application/json",
    }
    media_type = media_types.get(file_path.suffix, "application/octet-stream")
    return FileResponse(file_path, media_type=media_type)


@router.get("/list")
def list_prepared() -> Dict[str, Any]:
    """@brief List all prepared transcriptions with metadata.

    @returns JSON with items array containing id, name, source, language, model, status, duration_sec
    """
    if not OUTPUT_DIR.exists():
        return {"items": []}
    items = []
    for d in sorted(OUTPUT_DIR.iterdir()):
        manifest_path = d / "manifest.json"
        if manifest_path.exists():
            manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
            items.append({
                "id": manifest.get("id", d.name),
                "name": manifest.get("name"),
                "source": manifest.get("source"),
                "language": manifest.get("language"),
                "model": manifest.get("model"),
                "status": manifest.get("status", "done"),
                "duration_sec": manifest.get("duration_sec"),
                "created_at": manifest.get("created_at"),
                "manifest_url": f"/viewer/files/{d.name}/manifest.json",
            })
    return {"items": items}
