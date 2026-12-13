import base64
import asyncio
import json
import logging
import os
import queue
import subprocess
import tempfile
import threading
import time
from enum import Enum
from pathlib import Path
from typing import Any, Dict, List, Optional

import numpy as np
from fastapi import Body, FastAPI, WebSocket, WebSocketDisconnect
from fastapi.responses import StreamingResponse
from pydantic import BaseModel

logger = logging.getLogger("magical-oak")

try:
    import sounddevice as sd
except Exception:  # pragma: no cover - optional dependency
    sd = None

try:
    from faster_whisper import WhisperModel
except Exception:  # pragma: no cover - optional dependency
    WhisperModel = None

app = FastAPI()

from app.core.viewer_routes import router as viewer_core_router
from app.viewer import router as viewer_router
app.include_router(viewer_core_router)
app.include_router(viewer_router)


WHISPER_MODELS = {
    "tiny": {"params": "39M", "size_mb": 75, "relative_speed": 32, "english_only": "tiny.en", "note": "Fastest, lowest accuracy. Good for quick tests."},
    "tiny.en": {"params": "39M", "size_mb": 75, "relative_speed": 32, "english_only": True, "note": "English-only tiny — slightly better than multilingual tiny for English."},
    "base": {"params": "74M", "size_mb": 142, "relative_speed": 16, "english_only": "base.en", "note": "Fast, slightly better than tiny."},
    "base.en": {"params": "74M", "size_mb": 142, "relative_speed": 16, "english_only": True, "note": "English-only base."},
    "small": {"params": "244M", "size_mb": 466, "relative_speed": 6, "english_only": "small.en", "note": "Good balance of speed and accuracy."},
    "small.en": {"params": "244M", "size_mb": 466, "relative_speed": 6, "english_only": True, "note": "English-only small."},
    "medium": {"params": "769M", "size_mb": 1500, "relative_speed": 2, "english_only": "medium.en", "note": "High accuracy, slower. Good for most languages."},
    "medium.en": {"params": "769M", "size_mb": 1500, "relative_speed": 2, "english_only": True, "note": "English-only medium."},
    "large-v1": {"params": "1550M", "size_mb": 3100, "relative_speed": 1, "english_only": None, "note": "Original large model."},
    "large-v2": {"params": "1550M", "size_mb": 3100, "relative_speed": 1, "english_only": None, "note": "Improved large model."},
    "large-v3": {"params": "1550M", "size_mb": 3100, "relative_speed": 1, "english_only": None, "note": "Best accuracy, slowest. Recommended for production."},
    "distil-large-v3": {"params": "756M", "size_mb": 1500, "relative_speed": 3, "english_only": None, "note": "Distilled large-v3 — 2-3x faster, nearly same accuracy. Good compromise."},
    "distil-medium.en": {"params": "394M", "size_mb": 800, "relative_speed": 4, "english_only": True, "note": "Distilled medium, English-only. Fast and accurate for English."},
}


class WhisperEngine:
    def __init__(self) -> None:
        self.default_size = os.getenv("WHISPER_MODEL", "large-v3")
        self.device = os.getenv("WHISPER_DEVICE", "cpu")
        self.compute_type = os.getenv("WHISPER_COMPUTE", "int8")
        self.available = WhisperModel is not None
        self.load_error: Optional[str] = None if self.available else "faster-whisper not available"
        self._models: Dict[str, Any] = {}

    def _get_model(self, size: Optional[str] = None):
        size = size or self.default_size
        if not self.available:
            return None
        if size not in self._models:
            logger.info("Loading Whisper model '%s' (device=%s, compute=%s)...", size, self.device, self.compute_type)
            t0 = time.time()
            self._models[size] = WhisperModel(
                size, device=self.device, compute_type=self.compute_type
            )
            logger.info("Model '%s' loaded in %.1fs", size, time.time() - t0)
        return self._models[size]

    def transcribe(self, audio_bytes: bytes, language: Optional[str]) -> List[Dict[str, Any]]:
        if not audio_bytes:
            return []
        model = self._get_model()
        if model is None:
            return [
                {
                    "text": f"[mock] {len(audio_bytes)} bytes",
                    "start": 0.0,
                    "end": 0.0,
                }
            ]
        audio = np.frombuffer(audio_bytes, dtype=np.int16).astype(np.float32) / 32768.0
        segments, _info = model.transcribe(audio, language=language, vad_filter=True)
        return [{"text": s.text.strip(), "start": s.start, "end": s.end} for s in segments]



class Diarizer:
    def __init__(self) -> None:
        self.enabled = os.getenv("DIARIZATION", "0") == "1"
        self.pipeline = None
        self.load_error: Optional[str] = None
        if self.enabled:
            token = os.getenv("PYANNOTE_TOKEN")
            if not token:
                self.load_error = "PYANNOTE_TOKEN missing"
                return
            try:
                from pyannote.audio import Pipeline

                self.pipeline = Pipeline.from_pretrained(
                    "pyannote/speaker-diarization", use_auth_token=token
                )
            except Exception as exc:
                self.load_error = str(exc)
                self.pipeline = None

    def label(self, _audio_bytes: bytes) -> str:
        if not self.enabled or self.pipeline is None:
            return "unknown"
        return "speaker_1"


class ListenManager:
    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._thread: Optional[threading.Thread] = None
        self._stop_event = threading.Event()
        self._audio_queue: Optional[queue.Queue[bytes]] = None
        self._transcript_queue: Optional[queue.Queue[Dict[str, Any]]] = None
        self._config: Dict[str, Any] = {}
        self.running = False
        self.last_error: Optional[str] = None

    @property
    def transcript_queue(self) -> Optional[queue.Queue]:
        return self._transcript_queue

    @property
    def config(self) -> Dict[str, Any]:
        return dict(self._config)

    def start(self, config: Dict[str, Any]) -> Dict[str, Any]:
        with self._lock:
            if self.running:
                return {"status": "already_running", "config": self.config}
            if sd is None:
                return {"status": "error", "error": "sounddevice not installed"}

            self._stop_event = threading.Event()
            self._audio_queue = queue.Queue()
            self._transcript_queue = queue.Queue()
            self._config = config
            self.last_error = None

            self._thread = threading.Thread(target=self._run, daemon=True)
            self._thread.start()
            self.running = True
            return {"status": "started", "config": self.config}

    def stop(self) -> Dict[str, Any]:
        with self._lock:
            if not self.running:
                return {"status": "not_running"}
            self._stop_event.set()
            self.running = False
            return {"status": "stopping"}

    def _run(self) -> None:
        try:
            if sd is None:
                self.last_error = "sounddevice not installed"
                return

            device = self._config.get("device")
            sample_rate = int(self._config.get("sampleRate", 16000))
            channels = int(self._config.get("channels", 1))
            chunk_ms = int(self._config.get("chunkMs", 1000))
            source_lang = self._config.get("sourceLang")
            stream_id = self._config.get("streamId", "device")

            chunk_bytes = int(sample_rate * channels * 2 * (chunk_ms / 1000.0))
            buffer = bytearray()

            def callback(indata: bytes, _frames: int, _time: Any, status: Any) -> None:
                if status:
                    pass
                if self._audio_queue is not None:
                    self._audio_queue.put(bytes(indata))

            with sd.RawInputStream(
                samplerate=sample_rate,
                channels=channels,
                dtype="int16",
                device=device,
                callback=callback,
            ):
                while not self._stop_event.is_set():
                    if self._audio_queue is None:
                        time.sleep(0.1)
                        continue
                    try:
                        data = self._audio_queue.get(timeout=0.1)
                    except queue.Empty:
                        continue
                    buffer.extend(data)
                    while len(buffer) >= chunk_bytes and chunk_bytes > 0:
                        chunk = bytes(buffer[:chunk_bytes])
                        del buffer[:chunk_bytes]
                        events = build_transcript_events(
                            chunk, source_lang, sample_rate, stream_id
                        )
                        for event in events:
                            if self._transcript_queue is not None:
                                self._transcript_queue.put(event)
        except Exception as exc:
            self.last_error = str(exc)
        finally:
            with self._lock:
                self.running = False


def build_transcript_events(
    audio_bytes: bytes,
    source_lang: Optional[str],
    sample_rate: int,
    stream_id: str,
) -> List[Dict[str, Any]]:
    segments = engine.transcribe(audio_bytes, source_lang)
    if not segments:
        return []
    offset_ms = int(time.time() * 1000)
    events: List[Dict[str, Any]] = []
    for seg in segments:
        start_ms = int(seg.get("start", 0.0) * 1000)
        end_ms = int(seg.get("end", 0.0) * 1000)
        events.append(
            {
                "type": "transcript",
                "streamId": stream_id,
                "text": seg.get("text", ""),
                "isFinal": True,
                "speaker": diarizer.label(audio_bytes),
                "startMs": start_ms or offset_ms,
                "endMs": end_ms or offset_ms,
                "sampleRate": sample_rate,
            }
        )
    return events


engine = WhisperEngine()
diarizer = Diarizer()
listener = ListenManager()


class TimestampLevel(str, Enum):
    none = "none"
    sentences = "sentences"
    words = "words"


class OutputMode(str, Enum):
    json = "json"
    file = "file"
    stream = "stream"


class TranscribeFileRequest(BaseModel):
    file_path: str
    language: str = "sr"
    timestamps: TimestampLevel = TimestampLevel.none
    output: OutputMode = OutputMode.json
    start_sec: Optional[float] = None
    end_sec: Optional[float] = None
    model: Optional[str] = None


def _extract_segment(
    file_path: str, start_sec: Optional[float], end_sec: Optional[float]
) -> str:
    tmp = tempfile.NamedTemporaryFile(suffix=".wav", delete=False)
    tmp_name = tmp.name
    tmp.close()
    cmd = ["ffmpeg", "-y"]
    if start_sec is not None:
        cmd += ["-ss", str(start_sec)]
    cmd += ["-i", file_path]
    if end_sec is not None:
        to_val = end_sec if start_sec is None else end_sec - start_sec
        cmd += ["-t", str(to_val)]
    cmd += ["-ar", "16000", "-ac", "1", tmp_name]
    subprocess.run(cmd, capture_output=True, check=True)
    return tmp_name


def _prepare_transcription(req: TranscribeFileRequest):
    """Validate request and prepare file path. Returns (path, transcribe_path, tmp_path) or raises."""
    path = Path(req.file_path)
    transcribe_path = str(path)
    tmp_path: Optional[str] = None
    if req.start_sec is not None or req.end_sec is not None:
        tmp_path = _extract_segment(str(path), req.start_sec, req.end_sec)
        transcribe_path = tmp_path
    return path, transcribe_path, tmp_path


def _build_segment_entry(s, timestamps: str, word_timestamps: bool) -> Dict[str, Any]:
    entry: Dict[str, Any] = {"text": s.text.strip()}
    if timestamps in ("sentences", "words"):
        entry["start"] = round(s.start, 3)
        entry["end"] = round(s.end, 3)
    if word_timestamps and s.words:
        entry["words"] = [
            {"word": w.word.strip(), "start": round(w.start, 3), "end": round(w.end, 3)}
            for w in s.words
        ]
    return entry


def _offset_entry(entry: Dict[str, Any], offset: float) -> Dict[str, Any]:
    if "start" in entry:
        entry["start"] = round(entry["start"] + offset, 3)
    if "end" in entry:
        entry["end"] = round(entry["end"] + offset, 3)
    for w in entry.get("words", []):
        w["start"] = round(w["start"] + offset, 3)
        w["end"] = round(w["end"] + offset, 3)
    return entry


@app.post("/transcribe")
def transcribe_file_endpoint(req: TranscribeFileRequest):
    path = Path(req.file_path)
    if not path.is_file():
        return {"error": f"File not found: {req.file_path}"}

    if req.output == OutputMode.stream:
        return StreamingResponse(_stream_transcribe(req, path), media_type="application/x-ndjson")

    path, transcribe_path, tmp_path = _prepare_transcription(req)

    model = engine._get_model(req.model)
    if model is None:
        segments_raw = [{"text": f"[mock] file: {req.file_path}", "start": 0.0, "end": 0.0}]
    else:
        word_timestamps = req.timestamps.value == "words"
        logger.info("Transcribing '%s' with model '%s'...", path.name, req.model or engine.default_size)
        t0 = time.time()
        segments_iter, _info = model.transcribe(
            transcribe_path, language=req.language, vad_filter=True, word_timestamps=word_timestamps
        )
        segments_raw = []
        for s in segments_iter:
            segments_raw.append(_build_segment_entry(s, req.timestamps.value, word_timestamps))
        logger.info("Transcription done in %.1fs, %d segments", time.time() - t0, len(segments_raw))

    if tmp_path:
        Path(tmp_path).unlink(missing_ok=True)

    offset = req.start_sec or 0.0
    if offset and req.timestamps.value != "none":
        for seg in segments_raw:
            _offset_entry(seg, offset)

    result = {"file": str(path), "language": req.language, "segments": segments_raw}

    if req.output == OutputMode.file:
        out_path = path.with_suffix(".json")
        out_path.write_text(json.dumps(result, ensure_ascii=False, indent=2), encoding="utf-8")
        return {"status": "written", "output_path": str(out_path)}

    return result


def _stream_transcribe(req: TranscribeFileRequest, path: Path):
    """Generator that yields NDJSON lines: progress events then segment events."""
    t0 = time.time()
    offset = req.start_sec or 0.0
    word_timestamps = req.timestamps.value == "words"

    yield json.dumps({"event": "start", "file": str(path), "model": req.model or engine.default_size,
                       "language": req.language}, ensure_ascii=False) + "\n"

    # Load model
    model = engine._get_model(req.model)
    if model is None:
        yield json.dumps({"event": "error", "message": "Whisper not available"}) + "\n"
        return
    yield json.dumps({"event": "model_loaded", "elapsed_sec": round(time.time() - t0, 1)}) + "\n"

    # Extract segment if needed
    _, transcribe_path, tmp_path = _prepare_transcription(req)
    yield json.dumps({"event": "audio_ready", "elapsed_sec": round(time.time() - t0, 1)}) + "\n"

    # Transcribe — iterate segments as they arrive
    segments_iter, _info = model.transcribe(
        transcribe_path, language=req.language, vad_filter=True, word_timestamps=word_timestamps
    )
    count = 0
    for s in segments_iter:
        entry = _build_segment_entry(s, req.timestamps.value, word_timestamps)
        if offset and req.timestamps.value != "none":
            _offset_entry(entry, offset)
        count += 1
        yield json.dumps({"event": "segment", "index": count, **entry}, ensure_ascii=False) + "\n"

    if tmp_path:
        Path(tmp_path).unlink(missing_ok=True)

    yield json.dumps({"event": "done", "total_segments": count,
                       "elapsed_sec": round(time.time() - t0, 1)}) + "\n"


@app.get("/models")
def list_models() -> Dict[str, Any]:
    models = {
        name: {**info, "loaded": name in engine._models}
        for name, info in WHISPER_MODELS.items()
    }
    # Include any custom-loaded models not in the catalog
    for name in engine._models:
        if name not in models:
            models[name] = {"loaded": True, "note": "Custom model"}
    return {
        "default": engine.default_size,
        "loaded": list(engine._models.keys()),
        "models": models,
    }


class LoadModelRequest(BaseModel):
    model: str


@app.post("/models/load")
def load_model(req: LoadModelRequest) -> Dict[str, Any]:
    """Pre-load a model by name or HuggingFace ID (e.g. 'Systran/faster-whisper-large-v3')."""
    if not engine.available:
        return {"error": "faster-whisper not available"}
    if req.model in engine._models:
        return {"status": "already_loaded", "model": req.model}
    try:
        t0 = time.time()
        engine._get_model(req.model)
        return {"status": "loaded", "model": req.model, "elapsed_sec": round(time.time() - t0, 1)}
    except Exception as exc:
        return {"error": str(exc), "model": req.model}


@app.get("/health")
def health() -> Dict[str, Any]:
    return {
        "status": "ok",
        "whisper": {
            "available": engine.available,
            "defaultModel": engine.default_size,
            "availableModels": list(WHISPER_MODELS.keys()),
            "loadedModels": list(engine._models.keys()),
            "device": engine.device,
            "compute": engine.compute_type,
            "loadError": engine.load_error,
        },
        "diarization": {
            "enabled": diarizer.enabled,
            "available": diarizer.pipeline is not None,
            "loadError": diarizer.load_error,
        },
        "listener": {
            "running": listener.running,
            "lastError": listener.last_error,
        },
    }


@app.get("/devices")
def list_devices() -> Dict[str, Any]:
    if sd is None:
        return {"available": False, "error": "sounddevice not installed", "devices": []}
    devices = []
    for idx, dev in enumerate(sd.query_devices()):
        devices.append(
            {
                "index": idx,
                "name": dev.get("name"),
                "maxInputChannels": dev.get("max_input_channels"),
                "defaultSampleRate": dev.get("default_samplerate"),
            }
        )
    default_device = None
    try:
        default_device = sd.default.device[0]
    except Exception:
        default_device = None
    return {"available": True, "defaultInput": default_device, "devices": devices}


@app.post("/listen/start")
def listen_start(payload: Dict[str, Any] = Body(default={})) -> Dict[str, Any]:
    device = payload.get("device", os.getenv("INPUT_DEVICE"))
    sample_rate = payload.get("sampleRate", os.getenv("INPUT_SAMPLE_RATE", 16000))
    channels = payload.get("channels", os.getenv("INPUT_CHANNELS", 1))
    chunk_ms = payload.get("chunkMs", os.getenv("INPUT_CHUNK_MS", 1000))
    source_lang = payload.get("sourceLang", os.getenv("INPUT_SOURCE_LANG"))
    stream_id = payload.get("streamId", os.getenv("INPUT_STREAM_ID", "device"))

    config = {
        "device": device,
        "sampleRate": int(sample_rate),
        "channels": int(channels),
        "chunkMs": int(chunk_ms),
        "sourceLang": source_lang,
        "streamId": stream_id,
    }
    return listener.start(config)


@app.post("/listen/stop")
def listen_stop() -> Dict[str, Any]:
    return listener.stop()


@app.get("/listen/status")
def listen_status() -> Dict[str, Any]:
    return {
        "running": listener.running,
        "config": listener.config,
        "lastError": listener.last_error,
    }


@app.websocket("/ws/listen")
async def ws_listen(websocket: WebSocket) -> None:
    await websocket.accept()

    try:
        while True:
            if not listener.running or listener.transcript_queue is None:
                await websocket.send_text(
                    json.dumps(
                        {
                            "type": "status",
                            "message": "listener not running",
                        }
                    )
                )
                await asyncio.sleep(1)
                continue

            item = await asyncio.to_thread(listener.transcript_queue.get)
            await websocket.send_text(json.dumps(item))
    except WebSocketDisconnect:
        return


@app.websocket("/ws/transcribe")
async def ws_transcribe(websocket: WebSocket) -> None:
    await websocket.accept()
    stream_id = "default"
    source_lang = None
    sample_rate = 16000

    try:
        while True:
            message = await websocket.receive()
            if "text" in message:
                payload = json.loads(message["text"])
                msg_type = payload.get("type")

                if msg_type == "start":
                    stream_id = payload.get("streamId", stream_id)
                    source_lang = payload.get("sourceLang")
                    sample_rate = int(payload.get("sampleRate", sample_rate))
                    await websocket.send_text(
                        json.dumps(
                            {
                                "type": "status",
                                "streamId": stream_id,
                                "message": "started",
                            }
                        )
                    )
                    continue

                if msg_type == "text":
                    text = payload.get("text", "")
                    await websocket.send_text(
                        json.dumps(
                            {
                                "type": "transcript",
                                "streamId": stream_id,
                                "text": text,
                                "isFinal": True,
                                "speaker": diarizer.label(b""),
                                "startMs": 0,
                                "endMs": 0,
                            }
                        )
                    )
                    continue

                if msg_type == "audio":
                    audio_base64 = payload.get("audioBase64", "")
                    audio_bytes = base64.b64decode(audio_base64)
                    await _handle_audio(
                        websocket, stream_id, source_lang, sample_rate, audio_bytes
                    )
                    continue

                if msg_type == "flush":
                    await websocket.send_text(
                        json.dumps(
                            {
                                "type": "status",
                                "streamId": stream_id,
                                "message": "flushed",
                            }
                        )
                    )
                    continue

            if "bytes" in message:
                await _handle_audio(
                    websocket,
                    stream_id,
                    source_lang,
                    sample_rate,
                    message["bytes"],
                )

    except WebSocketDisconnect:
        return


async def _handle_audio(
    websocket: WebSocket,
    stream_id: str,
    source_lang: Optional[str],
    sample_rate: int,
    audio_bytes: bytes,
) -> None:
    events = build_transcript_events(audio_bytes, source_lang, sample_rate, stream_id)
    for event in events:
        await websocket.send_text(json.dumps(event))
