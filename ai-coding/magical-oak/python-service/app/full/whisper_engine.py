"""@file Whisper transcription engine with lazy model loading and caching.

@see app.main for global engine instance
"""

import logging
import os
import time
from typing import Any, Dict, List, Optional

import numpy as np

try:
    from faster_whisper import WhisperModel
except Exception:
    WhisperModel = None

logger = logging.getLogger("magical-oak.whisper")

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
    """@brief Lazy-loading Whisper model manager with caching."""

    def __init__(self) -> None:
        self.default_size = os.getenv("WHISPER_MODEL", "large-v3")
        self.device = os.getenv("WHISPER_DEVICE", "cpu")
        self.compute_type = os.getenv("WHISPER_COMPUTE", "int8")
        self.available = WhisperModel is not None
        self.load_error: Optional[str] = None if self.available else "faster-whisper not available"
        self._models: Dict[str, Any] = {}

    def _get_model(self, size: Optional[str] = None):
        """@brief Get or load a Whisper model by size name.

        @param size Model size (tiny, small, medium, large-v3, etc.)
        @returns WhisperModel instance or None
        """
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
        """@brief Transcribe raw PCM audio bytes.

        @param audio_bytes PCM int16 audio data
        @param language Source language code
        @returns List of segment dicts with text, start, end
        """
        if not audio_bytes:
            return []
        model = self._get_model()
        if model is None:
            return [{"text": f"[mock] {len(audio_bytes)} bytes", "start": 0.0, "end": 0.0}]
        audio = np.frombuffer(audio_bytes, dtype=np.int16).astype(np.float32) / 32768.0
        segments, _info = model.transcribe(audio, language=language, vad_filter=True)
        return [{"text": s.text.strip(), "start": s.start, "end": s.end} for s in segments]
