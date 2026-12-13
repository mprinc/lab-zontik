"""Tests for main.py — Diarizer, ListenManager, health, models, transcribe endpoints."""

import json
from unittest.mock import patch, MagicMock

import numpy as np
import pytest
from fastapi.testclient import TestClient


@pytest.fixture
def client():
    from app.main import app
    return TestClient(app)


class TestHealthEndpoint:
    def test_returns_ok(self, client):
        resp = client.get("/health")
        assert resp.status_code == 200
        data = resp.json()
        assert data["status"] == "ok"
        assert "whisper" in data
        assert "diarization" in data
        assert "listener" in data

    def test_whisper_info(self, client):
        resp = client.get("/health")
        w = resp.json()["whisper"]
        assert "available" in w
        assert "defaultModel" in w
        assert "device" in w


class TestModelsEndpoint:
    def test_list_models(self, client):
        resp = client.get("/models")
        assert resp.status_code == 200
        data = resp.json()
        assert "default" in data
        assert "models" in data
        assert "tiny" in data["models"]
        assert "large-v3" in data["models"]

    def test_model_has_loaded_field(self, client):
        resp = client.get("/models")
        for name, info in resp.json()["models"].items():
            assert "loaded" in info, f"{name} missing 'loaded'"

    def test_load_model_unavailable(self, client):
        with patch("app.main.engine") as mock_engine:
            mock_engine.available = False
            resp = client.post("/models/load", json={"model": "tiny"})
            assert resp.status_code == 200
            assert "error" in resp.json()


class TestDevicesEndpoint:
    def test_devices_without_sounddevice(self, client):
        with patch("app.main.sd", None):
            resp = client.get("/devices")
            assert resp.status_code == 200
            data = resp.json()
            assert data["available"] is False


class TestDiarizer:
    def test_disabled_by_default(self):
        from app.full.diarizer import Diarizer
        d = Diarizer()
        assert d.enabled is False
        assert d.label(b"") == "unknown"

    def test_enabled_without_token(self):
        with patch.dict("os.environ", {"DIARIZATION": "1"}):
            from app.full.diarizer import Diarizer
            d = Diarizer()
            assert d.enabled is True
            assert d.load_error == "PYANNOTE_TOKEN missing"


class TestListenManager:
    def test_initial_state(self):
        from app.full.listen import ListenManager
        lm = ListenManager()
        assert lm.running is False
        assert lm.transcript_queue is None
        assert lm.config == {}

    def test_stop_when_not_running(self):
        from app.full.listen import ListenManager
        lm = ListenManager()
        result = lm.stop()
        assert result["status"] == "not_running"

    def test_start_without_sounddevice(self):
        from app.full.listen import ListenManager
        with patch("app.main.sd", None):
            lm = ListenManager()
            result = lm.start({"device": 0})
            assert result["status"] == "error"


class TestListenEndpoints:
    def test_listen_status(self, client):
        resp = client.get("/listen/status")
        assert resp.status_code == 200
        data = resp.json()
        assert "running" in data
        assert "config" in data

    def test_listen_stop(self, client):
        resp = client.post("/listen/stop")
        assert resp.status_code == 200


class TestTranscribeEndpoint:
    def test_file_not_found(self, client):
        resp = client.post("/transcribe", json={
            "file_path": "/nonexistent/file.mp3", "language": "sr"
        })
        assert resp.status_code == 200
        assert "error" in resp.json()

    def test_json_mode_with_mock(self, client, tmp_path):
        source = tmp_path / "test.mp3"
        source.write_bytes(b"fake")
        mock_model = MagicMock()
        mock_model.transcribe.return_value = ([], None)
        with patch("app.main.engine") as mock_engine:
            mock_engine._get_model.return_value = mock_model
            # Still returns error because file format, but tests the routing
            resp = client.post("/transcribe", json={
                "file_path": str(source), "language": "sr"
            })
            assert resp.status_code == 200

    def test_stream_mode_file_not_found(self, client):
        resp = client.post("/transcribe", json={
            "file_path": "/nonexistent.mp3", "language": "sr", "output": "stream"
        })
        assert resp.status_code == 200

    def test_transcribe_with_time_range(self, client, tmp_path):
        source = tmp_path / "test.mp3"
        source.write_bytes(b"fake")
        tmp_wav = tmp_path / "seg.wav"
        tmp_wav.write_bytes(b"fake wav")
        with patch("app.main.engine") as mock_engine, \
             patch("app.main._extract_segment", return_value=str(tmp_wav)):
            mock_engine._get_model.return_value = None
            resp = client.post("/transcribe", json={
                "file_path": str(source), "language": "sr",
                "start_sec": 10, "end_sec": 20
            })
            assert resp.status_code == 200


class TestBuildTranscriptEvents:
    def test_empty_audio(self):
        from app.main import build_transcript_events
        with patch("app.main.engine") as mock_engine:
            mock_engine.transcribe.return_value = []
            events = build_transcript_events(b"", "sr", 16000, "test")
            assert events == []

    def test_builds_events(self):
        from app.main import build_transcript_events
        with patch("app.main.engine") as mock_engine, \
             patch("app.main.diarizer") as mock_diarizer:
            mock_engine.transcribe.return_value = [
                {"text": "Тест", "start": 0.0, "end": 1.5}
            ]
            mock_diarizer.label.return_value = "speaker_1"
            events = build_transcript_events(b"\x00\x01", "sr", 16000, "stream1")
            assert len(events) == 1
            assert events[0]["type"] == "transcript"
            assert events[0]["streamId"] == "stream1"
            assert events[0]["text"] == "Тест"
            assert events[0]["speaker"] == "speaker_1"
