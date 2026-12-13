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


class TestExtractSegment:
    def test_calls_ffmpeg(self, tmp_path):
        from app.main import _extract_segment
        with patch("app.main.subprocess.run") as mock_run:
            result = _extract_segment("/tmp/in.mp3", 10.0, 30.0)
            mock_run.assert_called_once()
            cmd = mock_run.call_args[0][0]
            assert "-ss" in cmd
            assert "-t" in cmd

    def test_without_start(self, tmp_path):
        from app.main import _extract_segment
        with patch("app.main.subprocess.run") as mock_run:
            _extract_segment("/tmp/in.mp3", None, 60.0)
            cmd = mock_run.call_args[0][0]
            assert "-ss" not in cmd
            assert "-t" in cmd


class TestPrepareTranscription:
    def test_no_time_range(self):
        from app.main import _prepare_transcription, TranscribeFileRequest
        req = TranscribeFileRequest(file_path="/tmp/test.mp3", language="sr")
        path, transcribe_path, tmp_path = _prepare_transcription(req)
        assert str(path) == "/tmp/test.mp3"
        assert transcribe_path == "/tmp/test.mp3"
        assert tmp_path is None

    def test_with_time_range(self):
        from app.main import _prepare_transcription, TranscribeFileRequest
        with patch("app.main._extract_segment", return_value="/tmp/seg.wav"):
            req = TranscribeFileRequest(file_path="/tmp/test.mp3", language="sr", start_sec=10, end_sec=20)
            path, transcribe_path, tmp_path = _prepare_transcription(req)
            assert transcribe_path == "/tmp/seg.wav"
            assert tmp_path == "/tmp/seg.wav"


class TestBuildSegmentEntry:
    def test_no_timestamps(self):
        from app.main import _build_segment_entry
        seg = MagicMock(text=" Hello ", start=0.0, end=1.0, words=None)
        entry = _build_segment_entry(seg, "none", False)
        assert entry == {"text": "Hello"}
        assert "start" not in entry

    def test_sentences_timestamps(self):
        from app.main import _build_segment_entry
        seg = MagicMock(text=" Hello ", start=0.123, end=1.456, words=None)
        entry = _build_segment_entry(seg, "sentences", False)
        assert entry["start"] == 0.123
        assert entry["end"] == 1.456

    def test_word_timestamps(self):
        from app.main import _build_segment_entry
        word = MagicMock(word=" Hi ", start=0.1, end=0.3)
        seg = MagicMock(text=" Hi there ", start=0.0, end=1.0, words=[word])
        entry = _build_segment_entry(seg, "words", True)
        assert len(entry["words"]) == 1
        assert entry["words"][0]["word"] == "Hi"


class TestOffsetEntry:
    def test_offsets_times(self):
        from app.main import _offset_entry
        entry = {"text": "hi", "start": 1.0, "end": 2.0}
        _offset_entry(entry, 30.0)
        assert entry["start"] == 31.0
        assert entry["end"] == 32.0

    def test_offsets_words(self):
        from app.main import _offset_entry
        entry = {"text": "hi", "start": 1.0, "end": 2.0, "words": [{"start": 1.0, "end": 1.5}]}
        _offset_entry(entry, 10.0)
        assert entry["words"][0]["start"] == 11.0

    def test_no_times(self):
        from app.main import _offset_entry
        entry = {"text": "hi"}
        _offset_entry(entry, 10.0)
        assert "start" not in entry


class TestTranscribeJsonMode:
    def test_json_with_mock_model(self, client, tmp_path):
        source = tmp_path / "test.mp3"
        source.write_bytes(b"fake")
        mock_seg = MagicMock(text=" Test ", start=0.0, end=1.0, words=None)
        mock_model = MagicMock()
        mock_model.transcribe.return_value = ([mock_seg], None)
        with patch("app.main.engine") as mock_engine:
            mock_engine._get_model.return_value = mock_model
            mock_engine.default_size = "small"
            resp = client.post("/transcribe", json={
                "file_path": str(source), "language": "sr", "timestamps": "sentences"
            })
            assert resp.status_code == 200
            data = resp.json()
            assert len(data["segments"]) == 1
            assert data["segments"][0]["text"] == "Test"

    def test_file_output_mode(self, client, tmp_path):
        source = tmp_path / "test.mp3"
        source.write_bytes(b"fake")
        with patch("app.main.engine") as mock_engine:
            mock_engine._get_model.return_value = None
            resp = client.post("/transcribe", json={
                "file_path": str(source), "language": "sr", "output": "file"
            })
            assert resp.status_code == 200
            data = resp.json()
            assert data["status"] == "written"
            assert (tmp_path / "test.json").exists()

    def test_stream_output_whisper_unavailable(self, client, tmp_path):
        source = tmp_path / "test.mp3"
        source.write_bytes(b"fake")
        with patch("app.main.engine") as mock_engine:
            mock_engine._get_model.return_value = None
            mock_engine.default_size = "small"
            resp = client.post("/transcribe", json={
                "file_path": str(source), "language": "sr", "output": "stream"
            })
            lines = [json.loads(l) for l in resp.text.strip().split("\n") if l.strip()]
            events = [l["event"] for l in lines]
            assert "error" in events

    def test_stream_output_with_model(self, client, tmp_path):
        source = tmp_path / "test.mp3"
        source.write_bytes(b"fake")
        mock_seg = MagicMock(text=" Test ", start=0.0, end=1.0, words=None)
        mock_model = MagicMock()
        mock_model.transcribe.return_value = ([mock_seg], None)
        with patch("app.main.engine") as mock_engine:
            mock_engine._get_model.return_value = mock_model
            mock_engine.default_size = "small"
            resp = client.post("/transcribe", json={
                "file_path": str(source), "language": "sr", "output": "stream"
            })
            lines = [json.loads(l) for l in resp.text.strip().split("\n") if l.strip()]
            events = [l["event"] for l in lines]
            assert "start" in events
            assert "done" in events


class TestModelsLoad:
    def test_load_already_loaded(self, client):
        with patch("app.main.engine") as mock_engine:
            mock_engine.available = True
            mock_engine._models = {"small": "mock"}
            resp = client.post("/models/load", json={"model": "small"})
            assert resp.json()["status"] == "already_loaded"

    def test_load_success(self, client):
        with patch("app.main.engine") as mock_engine:
            mock_engine.available = True
            mock_engine._models = {}
            mock_engine._get_model.return_value = MagicMock()
            resp = client.post("/models/load", json={"model": "tiny"})
            assert resp.json()["status"] == "loaded"

    def test_load_fails(self, client):
        with patch("app.main.engine") as mock_engine:
            mock_engine.available = True
            mock_engine._models = {}
            mock_engine._get_model.side_effect = RuntimeError("boom")
            resp = client.post("/models/load", json={"model": "bad"})
            assert "error" in resp.json()


class TestListenEndpointsExtended:
    def test_listen_start_without_sd(self, client):
        with patch("app.main.sd", None):
            resp = client.post("/listen/start", json={})
            # ListenManager returns error
            assert resp.status_code == 200


class TestCustomLoadedModels:
    def test_custom_model_in_list(self, client):
        with patch("app.main.engine") as mock_engine:
            mock_engine.default_size = "small"
            mock_engine._models = {"custom-model": "mock"}
            resp = client.get("/models")
            models = resp.json()["models"]
            assert "custom-model" in models
            assert models["custom-model"]["loaded"] is True


class TestDevicesWithSd:
    def test_devices_with_sounddevice(self, client):
        mock_sd = MagicMock()
        mock_sd.query_devices.return_value = [
            {"name": "Built-in Mic", "max_input_channels": 2, "default_samplerate": 44100.0}
        ]
        mock_sd.default.device = [0, 1]
        with patch("app.main.sd", mock_sd):
            resp = client.get("/devices")
            data = resp.json()
            assert data["available"] is True
            assert len(data["devices"]) == 1
            assert data["defaultInput"] == 0

    def test_devices_default_error(self, client):
        mock_sd = MagicMock()
        mock_sd.query_devices.return_value = []
        mock_sd.default.device.__getitem__ = MagicMock(side_effect=Exception("no default"))
        with patch("app.main.sd", mock_sd):
            resp = client.get("/devices")
            data = resp.json()
            assert data["available"] is True
            assert data["defaultInput"] is None


class TestListenStartEndpoint:
    def test_listen_start_builds_config(self, client):
        with patch("app.main.listener") as mock_listener:
            mock_listener.start.return_value = {"status": "started"}
            resp = client.post("/listen/start", json={
                "device": 2, "sampleRate": 44100, "channels": 1
            })
            assert resp.status_code == 200
            call_config = mock_listener.start.call_args[0][0]
            assert call_config["device"] == 2
            assert call_config["sampleRate"] == 44100


    # WebSocket тестови (ws_transcribe, ws_listen) захтијевају async WS клијент
    # јер ws_transcribe користи `await websocket.receive()` паттерн
    # који не ради са TestClient sync websocket. Потребан httpx-ws или websockets.


class TestViewerPrepareOffset:
    def test_transcribe_with_offset(self, client, tmp_path):
        source = tmp_path / "test.mp3"
        source.write_bytes(b"fake")
        mock_seg = MagicMock(text=" Test ", start=5.0, end=10.0, words=None)
        mock_model = MagicMock()
        mock_model.transcribe.return_value = ([mock_seg], None)
        with patch("app.main.engine") as mock_engine, \
             patch("app.main._extract_segment", return_value=str(source)):
            mock_engine._get_model.return_value = mock_model
            mock_engine.default_size = "small"
            resp = client.post("/transcribe", json={
                "file_path": str(source), "language": "sr",
                "timestamps": "sentences", "start_sec": 30
            })
            data = resp.json()
            assert data["segments"][0]["start"] == 35.0
            assert data["segments"][0]["end"] == 40.0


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
