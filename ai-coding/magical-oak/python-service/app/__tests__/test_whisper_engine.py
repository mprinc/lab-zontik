"""Tests for full/whisper_engine.py — WhisperEngine, WHISPER_MODELS."""

from unittest.mock import patch, MagicMock

import numpy as np
import pytest

from app.full.whisper_engine import WhisperEngine, WHISPER_MODELS


class TestWhisperModels:
    def test_has_standard_models(self):
        assert "tiny" in WHISPER_MODELS
        assert "small" in WHISPER_MODELS
        assert "large-v3" in WHISPER_MODELS

    def test_model_has_required_fields(self):
        for name, info in WHISPER_MODELS.items():
            assert "params" in info, f"{name} missing params"
            assert "size_mb" in info, f"{name} missing size_mb"
            assert "relative_speed" in info, f"{name} missing relative_speed"
            assert "note" in info, f"{name} missing note"


class TestWhisperEngine:
    def test_init_without_whisper(self):
        with patch("app.full.whisper_engine.WhisperModel", None):
            engine = WhisperEngine()
            assert engine.available is False
            assert engine.load_error == "faster-whisper not available"

    def test_init_with_whisper(self):
        with patch("app.full.whisper_engine.WhisperModel", MagicMock()):
            engine = WhisperEngine()
            assert engine.available is True
            assert engine.load_error is None

    def test_get_model_returns_none_when_unavailable(self):
        with patch("app.full.whisper_engine.WhisperModel", None):
            engine = WhisperEngine()
            assert engine._get_model("small") is None

    def test_get_model_caches(self):
        mock_cls = MagicMock()
        with patch("app.full.whisper_engine.WhisperModel", mock_cls):
            engine = WhisperEngine()
            m1 = engine._get_model("small")
            m2 = engine._get_model("small")
            assert m1 is m2
            assert mock_cls.call_count == 1  # only created once

    def test_get_model_different_sizes(self):
        mock_cls = MagicMock()
        with patch("app.full.whisper_engine.WhisperModel", mock_cls):
            engine = WhisperEngine()
            engine._get_model("small")
            engine._get_model("large-v3")
            assert mock_cls.call_count == 2

    def test_transcribe_empty_bytes(self):
        with patch("app.full.whisper_engine.WhisperModel", MagicMock()):
            engine = WhisperEngine()
            result = engine.transcribe(b"", "sr")
            assert result == []

    def test_transcribe_mock_when_unavailable(self):
        with patch("app.full.whisper_engine.WhisperModel", None):
            engine = WhisperEngine()
            result = engine.transcribe(b"\x00\x01", "sr")
            assert len(result) == 1
            assert "[mock]" in result[0]["text"]

    def test_transcribe_calls_model(self):
        mock_segment = MagicMock()
        mock_segment.text = " Тест "
        mock_segment.start = 0.0
        mock_segment.end = 1.5

        mock_model = MagicMock()
        mock_model.transcribe.return_value = ([mock_segment], None)

        mock_cls = MagicMock(return_value=mock_model)
        with patch("app.full.whisper_engine.WhisperModel", mock_cls):
            engine = WhisperEngine()
            audio = np.zeros(16000, dtype=np.int16).tobytes()
            result = engine.transcribe(audio, "sr")
            assert len(result) == 1
            assert result[0]["text"] == "Тест"
            assert result[0]["start"] == 0.0
            assert result[0]["end"] == 1.5

    def test_default_size_from_env(self):
        with patch.dict(os.environ, {"WHISPER_MODEL": "medium"}):
            with patch("app.full.whisper_engine.WhisperModel", MagicMock()):
                engine = WhisperEngine()
                assert engine.default_size == "medium"


import os
