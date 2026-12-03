import hashlib
import json
import logging
import os
import subprocess
import time
from pathlib import Path
from typing import Any, Dict, List, Optional

import numpy as np
import httpx
from fastapi import APIRouter
from fastapi.responses import FileResponse, StreamingResponse
from pydantic import BaseModel

logger = logging.getLogger("magical-oak.viewer")

router = APIRouter(prefix="/viewer")

_LAT_TO_CYR = {
    "a": "а", "b": "б", "v": "в", "g": "г", "d": "д", "đ": "ђ", "e": "е",
    "ž": "ж", "z": "з", "i": "и", "j": "ј", "k": "к", "l": "л", "lj": "љ",
    "m": "м", "n": "н", "nj": "њ", "o": "о", "p": "п", "r": "р", "s": "с",
    "t": "т", "ć": "ћ", "u": "у", "f": "ф", "h": "х", "c": "ц", "č": "ч",
    "dž": "џ", "š": "ш",
    "A": "А", "B": "Б", "V": "В", "G": "Г", "D": "Д", "Đ": "Ђ", "E": "Е",
    "Ž": "Ж", "Z": "З", "I": "И", "J": "Ј", "K": "К", "L": "Л", "Lj": "Љ",
    "M": "М", "N": "Н", "Nj": "Њ", "O": "О", "P": "П", "R": "Р", "S": "С",
    "T": "Т", "Ć": "Ћ", "U": "У", "F": "Ф", "H": "Х", "C": "Ц", "Č": "Ч",
    "Dž": "Џ", "Š": "Ш",
}
# Digraphs first (longest match)
_LAT_DIGRAPHS = ["Dž", "dž", "Lj", "lj", "Nj", "nj"]


def _lat_to_cyr(text: str) -> str:
    result = []
    i = 0
    while i < len(text):
        matched = False
        for dg in _LAT_DIGRAPHS:
            if text[i:i+len(dg)] == dg:
                result.append(_LAT_TO_CYR[dg])
                i += len(dg)
                matched = True
                break
        if not matched:
            ch = text[i]
            result.append(_LAT_TO_CYR.get(ch, ch))
            i += 1
    return "".join(result)

OUTPUT_DIR = Path(__file__).resolve().parent.parent / "viewer_data"


def _make_id(file_path: str, model: str = "") -> str:
    key = f"{file_path}::{model}" if model else file_path
    return hashlib.sha256(key.encode()).hexdigest()[:12]


class PrepareRequest(BaseModel):
    file_path: str
    language: str = "sr"
    model: Optional[str] = None
    name: Optional[str] = None
    start_sec: Optional[float] = None
    end_sec: Optional[float] = None
    peaks_per_second: int = 100
    force: bool = False


class PrepareResponse(BaseModel):
    id: str
    status: str
    output_dir: str
    manifest_url: str


def _convert_to_ogg(src: str, dst: str, start_sec: Optional[float] = None, end_sec: Optional[float] = None) -> None:
    cmd = ["ffmpeg", "-y"]
    if start_sec is not None:
        cmd += ["-ss", str(start_sec)]
    cmd += ["-i", src]
    if end_sec is not None:
        t_val = end_sec - (start_sec or 0)
        cmd += ["-t", str(t_val)]
    cmd += ["-c:a", "libopus", "-b:a", "48k", "-ac", "1", dst]
    subprocess.run(cmd, capture_output=True, check=True)


def _generate_peaks(src: str, peaks_per_second: int) -> List[float]:
    """Decode audio to raw PCM via ffmpeg, return interleaved min/max peaks for wavesurfer."""
    sample_rate = 16000
    result = subprocess.run(
        ["ffmpeg", "-i", src, "-f", "s16le", "-ac", "1", "-ar", str(sample_rate), "-"],
        capture_output=True, check=True,
    )
    samples = np.frombuffer(result.stdout, dtype=np.int16).astype(np.float32)
    if len(samples) == 0:
        return []
    samples = samples / 32768.0
    duration_sec = len(samples) / sample_rate
    total_peaks = int(duration_sec * peaks_per_second)
    if total_peaks < 1:
        total_peaks = 1
    chunk_size = len(samples) // total_peaks
    if chunk_size < 1:
        chunk_size = 1
    peaks = []
    for i in range(total_peaks):
        start = i * chunk_size
        end = min(start + chunk_size, len(samples))
        chunk = samples[start:end]
        # Max absolute amplitude — wavesurfer mirrors automatically
        peaks.append(round(float(np.max(np.abs(chunk))), 4))
    return peaks


def _get_duration(src: str) -> float:
    result = subprocess.run(
        ["ffprobe", "-v", "quiet", "-show_entries", "format=duration",
         "-of", "default=noprint_wrappers=1:nokey=1", src],
        capture_output=True, check=True,
    )
    return float(result.stdout.strip())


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
            _convert_to_ogg(str(src), str(ogg_path), req.start_sec, req.end_sec)
            yield json.dumps({"event": "audio_converted", "elapsed_sec": round(time.time() - t0, 1)}) + "\n"
        else:
            yield json.dumps({"event": "audio_converted", "skipped": True}) + "\n"

        # 2. Get duration
        duration = _get_duration(str(ogg_path))
        yield json.dumps({"event": "duration", "duration_sec": round(duration, 2),
                          "elapsed_sec": round(time.time() - t0, 1)}) + "\n"

        # 3. Generate peaks (skip if exists)
        if not has_peaks:
            logger.info("Generating peaks...")
            peaks = _generate_peaks(str(ogg_path), req.peaks_per_second)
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


@router.get("/files/{file_id}/{filename}")
def serve_file(file_id: str, filename: str):
    file_path = OUTPUT_DIR / file_id / filename
    if not file_path.is_file():
        return {"error": "File not found"}
    media_types = {
        ".ogg": "audio/ogg",
        ".json": "application/json",
    }
    media_type = media_types.get(file_path.suffix, "application/octet-stream")
    return FileResponse(file_path, media_type=media_type)


LLM_PROXY_URL = os.environ.get("LLM_PROXY_URL", "http://localhost:5054")
LLM_DEFAULT_PROVIDER = os.environ.get("LLM_PROVIDER", "ollama")
LLM_DEFAULT_MODEL = os.environ.get("LLM_MODEL", "llama3:70b")

ANNOTATE_SYSTEM_PROMPT = """You annotate meeting transcript sentences in Serbian using inline Markdown.

EVERY sentence has a main topic/focus — always highlight it. Use these markers:

- **bold** = PRIMARY topic/focus of the sentence (the main thing being discussed — EVERY sentence has one)
- *italic* = secondary topic, supporting detail, or elaboration
- `backticks` = names, numbers, dates, specific terms
- <u>underline</u> = action items, tasks, obligations

Rules:
1. EVERY sentence MUST have at least one **bold** section (the primary topic)
2. Most sentences also have *italic* (secondary details)
3. Leave filler words (ево, значи, мислим, дакле, просто) unmarked
4. Return ONLY the annotated sentences, one per line, same order
5. Annotate ONLY the lines between >>> and <<<. Other lines are context — do NOT output them.

Example input:
Context before.
>>> Ево је само што кажем, да додам, и школа ће још додатно, причали смо да иде додатно, <<<
>>> Марко треба да пошаље извјештај до петка. <<<
>>> Одлучили смо да повећамо буџет за 20 процената. <<<
>>> Хвала вам свима на доласку, цијенимо вашу посвећеност. <<<
Context after.

Example output:
Ево је само што кажем, да додам, и **школа** ће још *додатно*, причали смо да иде *додатно*,
`Марко` <u>треба да пошаље извјештај</u> до `петка`.
**Одлучили смо да повећамо буџет** за `20 процената`.
Хвала вам свима на **доласку**, цијенимо вашу *посвећеност*."""


NORMALIZE_SYSTEM_PROMPT = """You fix speech-to-text transcription errors in Serbian sentences.

The input is automatic speech recognition output — it contains misheard words, wrong endings, merged/split words, and other ASR artifacts. Fix them using context, grammar, and common sense.

Rules:
1. Fix misheard words (e.g. "устече" → "усече", "ставла" → "стабла", "аутоматично" → "аутоматски")
2. Fix wrong word boundaries (merged or split words)
3. Fix grammatical endings and cases
4. Keep the SAME meaning — do NOT rephrase, summarize, or add content
5. Keep filler words if they sound natural (ево, значи, мислим) — only fix if clearly wrong
6. Return ONLY the corrected sentences, one per line, same order
7. Fix ONLY the lines between >>> and <<<. Other lines are context — do NOT output them.
8. If a sentence is already correct, return it unchanged.

Example input:
Context before.
>>> устече, ставла, крошње, <<<
>>> Аутоматично ћемо бити и за то. <<<
Context after.

Example output:
сече, стабла, крошње,
Аутоматски ће он бити изабран за то."""


class LLMBatchRequest(BaseModel):
    provider: Optional[str] = None
    model: Optional[str] = None
    batch_size: int = 10
    context_size: int = 5
    force: bool = False


def _llm_batch(
    segments: List[Dict[str, Any]],
    start_idx: int,
    batch_size: int,
    context_size: int,
    provider: Optional[str],
    model: Optional[str],
    system_prompt: str,
    text_field: str = "text",
) -> List[str]:
    """Send a batch with context to LLM proxy, return processed texts."""
    context_before = max(0, start_idx - context_size)
    end_idx = min(start_idx + batch_size, len(segments))
    context_after = min(end_idx + context_size, len(segments))

    lines = []
    for i in range(context_before, context_after):
        text = segments[i].get(text_field) or segments[i]["text"]
        if start_idx <= i < end_idx:
            lines.append(f">>> {text} <<<")
        else:
            lines.append(text)

    user_content = "\n".join(lines)

    payload: Dict[str, Any] = {
        "provider": provider or LLM_DEFAULT_PROVIDER,
        "model": model or LLM_DEFAULT_MODEL,
        "messages": [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_content},
        ],
        "temperature": 0.1,
    }

    resp = httpx.post(
        f"{LLM_PROXY_URL}/api/completion",
        json=payload,
        timeout=600.0,
    )
    resp.raise_for_status()
    data = resp.json()
    result_text = data.get("content") or data.get("choices", [{}])[0].get("message", {}).get("content", "")
    result_lines = [l.strip() for l in result_text.strip().split("\n") if l.strip()]

    expected = end_idx - start_idx
    if len(result_lines) < expected:
        result_lines.extend([""] * (expected - len(result_lines)))

    return result_lines[:expected]


def _llm_stream(file_id: str, req: LLMBatchRequest, system_prompt: str,
                 target_field: str, text_field: str = "text", label: str = "processed"):
    """Generic streaming LLM batch processor for annotate/normalize."""
    out_dir = OUTPUT_DIR / file_id
    manifest_path = out_dir / "manifest.json"
    if not manifest_path.exists():
        return {"error": "Not found"}

    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    segments = manifest.get("segments", [])

    if req.force:
        for s in segments:
            s.pop(target_field, None)

    def _stream():
        t0 = time.time()
        total = len(segments)

        # Find first unprocessed segment
        skip = 0
        for s in segments:
            if target_field in s:
                skip += 1
            else:
                break
        start_from = (skip // req.batch_size) * req.batch_size
        remaining = total - start_from
        total_batches = (remaining + req.batch_size - 1) // req.batch_size

        yield json.dumps({"event": "start", "total_segments": total,
                          "already_done": skip, "resuming_from": start_from,
                          "total_batches": total_batches}) + "\n"

        batches_done = 0
        for batch_start in range(start_from, total, req.batch_size):
            batch_end = min(batch_start + req.batch_size, total)

            # Skip if all segments in this batch already have the target field
            if all(target_field in segments[i] for i in range(batch_start, batch_end)):
                continue

            try:
                results = _llm_batch(
                    segments, batch_start, req.batch_size, req.context_size,
                    req.provider, req.model, system_prompt, text_field
                )
                for i, result_text in enumerate(results):
                    idx = batch_start + i
                    if result_text:
                        segments[idx][target_field] = result_text
                batches_done += 1
                elapsed = time.time() - t0
                avg_per_batch = elapsed / batches_done
                remaining_batches = total_batches - batches_done
                eta_sec = avg_per_batch * remaining_batches
                yield json.dumps({
                    "event": "progress",
                    "done": batch_end,
                    "total": total,
                    "percent": round(batch_end / total * 100, 1),
                    "batch": batches_done,
                    "total_batches": total_batches,
                    "elapsed_sec": round(elapsed, 1),
                    "avg_batch_sec": round(avg_per_batch, 1),
                    "eta_min": round(eta_sec / 60, 1),
                    "total_est_min": round(avg_per_batch * total_batches / 60, 1),
                }) + "\n"

                # Checkpoint: save manifest after each batch
                manifest_path.write_text(
                    json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8"
                )
            except Exception as exc:
                batches_done += 1
                yield json.dumps({
                    "event": "error",
                    "batch_start": batch_start,
                    "message": str(exc),
                }) + "\n"

        # Final save
        manifest_path.write_text(
            json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8"
        )
        yield json.dumps({
            "event": "done",
            label: sum(1 for s in segments if target_field in s),
            "elapsed_sec": round(time.time() - t0, 1),
        }) + "\n"

    return StreamingResponse(_stream(), media_type="application/x-ndjson")


@router.post("/annotate/{file_id}")
def annotate(file_id: str, req: LLMBatchRequest = LLMBatchRequest()) -> Any:
    return _llm_stream(file_id, req, ANNOTATE_SYSTEM_PROMPT,
                       target_field="annotated_text", text_field="normalized_text", label="annotated")


@router.post("/normalize/{file_id}")
def normalize(file_id: str, req: LLMBatchRequest = LLMBatchRequest()) -> Any:
    return _llm_stream(file_id, req, NORMALIZE_SYSTEM_PROMPT,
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
    peaks = _generate_peaks(source, peaks_per_second)
    peaks_path = out_dir / "peaks.json"
    peaks_path.write_text(json.dumps(peaks), encoding="utf-8")
    manifest["peaks_per_second"] = peaks_per_second
    manifest_path.write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")
    return {"status": "done", "peaks_count": len(peaks)}


@router.get("/list")
def list_prepared() -> Dict[str, Any]:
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
