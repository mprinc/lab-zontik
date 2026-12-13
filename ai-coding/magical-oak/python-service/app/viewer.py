import json
import logging
import os
import time
from pathlib import Path
from typing import Any, Dict, List, Optional

from fastapi import APIRouter
from fastapi.responses import FileResponse, StreamingResponse

from app.core.cyrillic import lat_to_cyr as _lat_to_cyr
from app.core.config import OUTPUT_DIR, make_id as _make_id
from app.core.models import PrepareRequest, LLMBatchRequest
from app.full.audio import convert_to_ogg, generate_peaks, get_duration
from app.full.llm_client import llm_stream, ANNOTATE_SYSTEM_PROMPT, NORMALIZE_SYSTEM_PROMPT

logger = logging.getLogger("magical-oak.viewer")

router = APIRouter(prefix="/viewer")


def _write_manifest(manifest_path: Path, file_id: str, req, src: Path,
                    duration: float, segments: list, status: str, peaks_per_second: int):
    manifest = {
        "id": file_id,
        "name": req.name or src.stem,
        "source": str(src),
        "language": req.language,
        "model": req.model or "large-v3",
        "created_at": time.strftime("%Y-%m-%dT%H:%M:%S"),
        "status": status,
        "duration_sec": round(duration, 2),
        "start_sec": req.start_sec,
        "end_sec": req.end_sec,
        "audio_url": f"/viewer/files/{file_id}/audio.ogg",
        "peaks_url": f"/viewer/files/{file_id}/peaks.json",
        "peaks_per_second": peaks_per_second,
        "segments": segments,
    }
    manifest_path.write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")


@router.post("/prepare")
def prepare(req: PrepareRequest) -> Any:
    from app.main import engine

    src = Path(req.file_path)
    if not src.is_file():
        return {"error": f"File not found: {req.file_path}"}

    time_key = f"{req.start_sec or ''}-{req.end_sec or ''}"
    file_id = _make_id(f"{req.file_path}::{time_key}", req.model or "default")
    out_dir = OUTPUT_DIR / file_id
    out_dir.mkdir(parents=True, exist_ok=True)

    manifest_path = out_dir / "manifest.json"
    if req.force:
        # Clear everything for fresh start
        for f in out_dir.iterdir():
            f.unlink()
    elif manifest_path.exists():
        manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
        if manifest.get("status") == "done":
            return {"id": file_id, "status": "already_prepared", "output_dir": str(out_dir),
                    "manifest_url": f"/viewer/files/{file_id}/manifest.json", "manifest": manifest}
        # status == "processing" — resume from where it left off

    def _stream():
        t0 = time.time()
        ogg_path = out_dir / "audio.ogg"
        peaks_path = out_dir / "peaks.json"

        # Check what's already done (for resume)
        has_ogg = ogg_path.exists()
        has_peaks = peaks_path.exists()
        existing_manifest = json.loads(manifest_path.read_text(encoding="utf-8")) if manifest_path.exists() else None
        existing_segments = existing_manifest.get("segments", []) if existing_manifest else []

        if not existing_manifest:
            init_manifest = {
                "id": file_id,
                "name": req.name or src.stem,
                "source": str(src),
                "language": req.language,
                "model": req.model or engine.default_size,
                "created_at": time.strftime("%Y-%m-%dT%H:%M:%S"),
                "status": "processing",
                "start_sec": req.start_sec,
                "end_sec": req.end_sec,
                "segments": [],
            }
            manifest_path.write_text(json.dumps(init_manifest, ensure_ascii=False, indent=2), encoding="utf-8")

        yield json.dumps({"event": "start", "id": file_id, "file": str(src),
                          "resuming": len(existing_segments) > 0}) + "\n"

        # 1. Convert to OGG (skip if exists)
        if not has_ogg:
            logger.info("Converting '%s' to OGG...", src.name)
            convert_to_ogg(str(src), str(ogg_path), req.start_sec, req.end_sec)
            yield json.dumps({"event": "audio_converted", "elapsed_sec": round(time.time() - t0, 1)}) + "\n"
        else:
            yield json.dumps({"event": "audio_converted", "skipped": True}) + "\n"

        # 2. Get duration
        duration = get_duration(str(ogg_path))
        yield json.dumps({"event": "duration", "duration_sec": round(duration, 2),
                          "elapsed_sec": round(time.time() - t0, 1)}) + "\n"

        # 3. Generate peaks (skip if exists)
        if not has_peaks:
            logger.info("Generating peaks...")
            peaks = generate_peaks(str(ogg_path), req.peaks_per_second)
            peaks_path.write_text(json.dumps(peaks), encoding="utf-8")
            yield json.dumps({"event": "peaks_generated", "count": len(peaks),
                              "elapsed_sec": round(time.time() - t0, 1)}) + "\n"
        else:
            yield json.dumps({"event": "peaks_generated", "skipped": True}) + "\n"

        # 4. Transcribe (resume if segments exist)
        if existing_segments:
            segments = existing_segments
            last_end = segments[-1]["end"]
            yield json.dumps({"event": "resuming_transcription",
                              "existing_segments": len(segments),
                              "last_end_sec": last_end}) + "\n"
        else:
            segments = []

        logger.info("Transcribing with model '%s'...", req.model or engine.default_size)
        model = engine._get_model(req.model)
        if model is None:
            yield json.dumps({"event": "error", "message": "Whisper not available"}) + "\n"
            return
        yield json.dumps({"event": "model_loaded", "elapsed_sec": round(time.time() - t0, 1)}) + "\n"

        if not existing_segments:
            segments_iter, _info = model.transcribe(
                str(ogg_path), language=req.language, vad_filter=True, word_timestamps=False
            )
            for i, s in enumerate(segments_iter):
                text = s.text.strip()
                if req.language == "sr":
                    text = _lat_to_cyr(text)
                seg = {
                    "id": f"s{i + 1:03d}",
                    "text": text,
                    "start": round(s.start, 3),
                    "end": round(s.end, 3),
                }
                segments.append(seg)
                if (i + 1) % 10 == 0:
                    percent = round(seg["end"] / duration * 100, 1) if duration > 0 else 0
                    elapsed = time.time() - t0
                    eta_sec = (elapsed / (percent / 100) - elapsed) if percent > 0 else 0
                    yield json.dumps({"event": "progress", "segments": i + 1,
                                      "last_end_sec": seg["end"], "percent": percent,
                                      "elapsed_sec": round(elapsed, 1),
                                      "eta_min": round(eta_sec / 60, 1),
                                      "total_est_min": round(elapsed / (percent / 100) / 60, 1) if percent > 0 else 0,
                                      }) + "\n"
                    # Checkpoint manifest
                    _write_manifest(manifest_path, file_id, req, src, duration, segments, "processing",
                                    req.peaks_per_second)

        yield json.dumps({"event": "transcription_done", "total_segments": len(segments),
                          "elapsed_sec": round(time.time() - t0, 1)}) + "\n"

        # 5. Write final manifest
        _write_manifest(manifest_path, file_id, req, src, duration, segments, "done",
                        req.peaks_per_second)

        yield json.dumps({"event": "done", "id": file_id,
                          "manifest_url": f"/viewer/files/{file_id}/manifest.json",
                          "elapsed_sec": round(time.time() - t0, 1)}) + "\n"

    return StreamingResponse(_stream(), media_type="application/x-ndjson")



@router.post("/annotate/{file_id}")
def annotate(file_id: str, req: LLMBatchRequest = LLMBatchRequest()) -> Any:
    return llm_stream(file_id, req, ANNOTATE_SYSTEM_PROMPT,
                      target_field="annotated_text", text_field="normalized_text", label="annotated")


@router.post("/normalize/{file_id}")
def normalize(file_id: str, req: LLMBatchRequest = LLMBatchRequest()) -> Any:
    return llm_stream(file_id, req, NORMALIZE_SYSTEM_PROMPT,
                      target_field="normalized_text", text_field="text", label="normalized")


@router.post("/regenerate-peaks/{file_id}")
def regenerate_peaks(file_id: str, peaks_per_second: int = 100) -> Dict[str, Any]:
    out_dir = OUTPUT_DIR / file_id
    manifest_path = out_dir / "manifest.json"
    if not manifest_path.exists():
        return {"error": "Not found"}
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    source = manifest.get("source", "")
    if not Path(source).is_file():
        return {"error": f"Source file not found: {source}"}
    peaks = generate_peaks(source, peaks_per_second)
    peaks_path = out_dir / "peaks.json"
    peaks_path.write_text(json.dumps(peaks), encoding="utf-8")
    manifest["peaks_per_second"] = peaks_per_second
    manifest_path.write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")
    return {"status": "done", "peaks_count": len(peaks)}


