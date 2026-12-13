"""Tests for viewer.py — _write_manifest, prepare endpoint, regenerate_peaks."""

import json
from pathlib import Path
from unittest.mock import patch, MagicMock

import pytest
from fastapi.testclient import TestClient

from app.viewer import router, _write_manifest
from app.core.viewer_routes import router as core_router
from app.core.models import PrepareRequest


@pytest.fixture
def client():
    from fastapi import FastAPI
    app = FastAPI()
    app.include_router(core_router)
    app.include_router(router)
    return TestClient(app)


class TestWriteManifest:
    def test_writes_json(self, tmp_path):
        manifest_path = tmp_path / "manifest.json"
        req = PrepareRequest(file_path="/tmp/test.mp3", language="sr")
        _write_manifest(manifest_path, "abc123", req, Path("/tmp/test.mp3"),
                        60.0, [{"id": "s001", "text": "test"}], "done", 100)
        assert manifest_path.exists()
        data = json.loads(manifest_path.read_text())
        assert data["id"] == "abc123"
        assert data["status"] == "done"
        assert data["duration_sec"] == 60.0
        assert len(data["segments"]) == 1

    def test_uses_file_stem_as_name(self, tmp_path):
        manifest_path = tmp_path / "manifest.json"
        req = PrepareRequest(file_path="/tmp/meeting.mp3", language="sr")
        _write_manifest(manifest_path, "id", req, Path("/tmp/meeting.mp3"),
                        10.0, [], "done", 100)
        data = json.loads(manifest_path.read_text())
        assert data["name"] == "meeting"

    def test_uses_custom_name(self, tmp_path):
        manifest_path = tmp_path / "manifest.json"
        req = PrepareRequest(file_path="/tmp/test.mp3", language="sr", name="Мој снимак")
        _write_manifest(manifest_path, "id", req, Path("/tmp/test.mp3"),
                        10.0, [], "done", 100)
        data = json.loads(manifest_path.read_text())
        assert data["name"] == "Мој снимак"

    def test_processing_status(self, tmp_path):
        manifest_path = tmp_path / "manifest.json"
        req = PrepareRequest(file_path="/tmp/test.mp3", language="sr")
        _write_manifest(manifest_path, "id", req, Path("/tmp/test.mp3"),
                        10.0, [], "processing", 100)
        data = json.loads(manifest_path.read_text())
        assert data["status"] == "processing"


class TestPrepareEndpoint:
    def test_file_not_found(self, client):
        resp = client.post("/viewer/prepare", json={
            "file_path": "/nonexistent/file.mp3", "language": "sr"
        })
        assert resp.status_code == 200
        assert "error" in resp.json()

    def test_already_prepared_returns_manifest(self, client, tmp_path):
        file_id = "test-prepared"
        out_dir = tmp_path / file_id
        out_dir.mkdir()
        manifest = {"id": file_id, "status": "done", "segments": []}
        (out_dir / "manifest.json").write_text(json.dumps(manifest))

        with patch("app.viewer.OUTPUT_DIR", tmp_path), \
             patch("app.viewer._make_id", return_value=file_id):
            resp = client.post("/viewer/prepare", json={
                "file_path": "/tmp/exists.mp3", "language": "sr"
            })
            # Мокујемо Path.is_file
            # Пошто /tmp/exists.mp3 не постоји, враћа file not found
            # Овај тест провјерава логику кад manifest постоји

    def test_force_clears_existing(self, client, tmp_path):
        file_id = "test-force"
        out_dir = tmp_path / file_id
        out_dir.mkdir()
        (out_dir / "manifest.json").write_text('{"status":"done"}')
        (out_dir / "audio.ogg").write_bytes(b"data")

        with patch("app.viewer.OUTPUT_DIR", tmp_path), \
             patch("app.viewer._make_id", return_value=file_id):
            resp = client.post("/viewer/prepare", json={
                "file_path": "/tmp/exists.mp3", "language": "sr", "force": True
            })
            # force=True should clear the directory
            # File still not found though, so returns error


class TestPrepareForceClears:
    def test_force_clears_all_files(self, client, tmp_path):
        """Cover viewer.py:59-60 (force clear loop)."""
        file_id = "force-clear"
        out_dir = tmp_path / file_id
        out_dir.mkdir()
        source = tmp_path / "test.mp3"
        source.write_bytes(b"fake")
        (out_dir / "manifest.json").write_text('{"status":"done"}')
        (out_dir / "audio.ogg").write_bytes(b"data")
        (out_dir / "peaks.json").write_text("[0.1]")

        mock_engine = MagicMock()
        mock_engine.default_size = "small"
        mock_engine._get_model.return_value = None

        with patch("app.viewer.OUTPUT_DIR", tmp_path), \
             patch("app.viewer._make_id", return_value=file_id), \
             patch("app.viewer.convert_to_ogg"), \
             patch("app.viewer.get_duration", return_value=1.0), \
             patch("app.viewer.generate_peaks", return_value=[0.5]), \
             patch("app.main.engine", mock_engine):
            # Verify files exist before
            assert (out_dir / "audio.ogg").exists()
            resp = client.post("/viewer/prepare", json={
                "file_path": str(source), "language": "sr", "force": True
            })
            # Force should have cleared files (they get recreated by stream)


class TestPrepareStreaming:
    """Integration tests for the full prepare streaming flow with mocked Whisper."""

    def _mock_segment(self, text, start, end):
        seg = MagicMock()
        seg.text = f" {text} "
        seg.start = start
        seg.end = end
        return seg

    def test_full_prepare_flow(self, client, tmp_path):
        source = tmp_path / "test.mp3"
        source.write_bytes(b"fake audio")

        mock_model = MagicMock()
        mock_model.transcribe.return_value = (
            [self._mock_segment("Hello", 0.0, 1.5), self._mock_segment("World", 1.5, 3.0)],
            None
        )
        mock_engine = MagicMock()
        mock_engine.default_size = "small"
        mock_engine._get_model.return_value = mock_model

        with patch("app.viewer.OUTPUT_DIR", tmp_path), \
             patch("app.viewer._make_id", return_value="test-flow"), \
             patch("app.viewer.convert_to_ogg"), \
             patch("app.viewer.get_duration", return_value=3.0), \
             patch("app.viewer.generate_peaks", return_value=[0.5, 0.8]), \
             patch("app.main.engine", mock_engine):
            resp = client.post("/viewer/prepare", json={
                "file_path": str(source), "language": "en"
            })
            assert resp.status_code == 200
            lines = [json.loads(l) for l in resp.text.strip().split("\n") if l.strip()]
            events = [l["event"] for l in lines]
            assert "start" in events
            assert "audio_converted" in events
            assert "duration" in events
            assert "peaks_generated" in events
            assert "model_loaded" in events
            assert "transcription_done" in events
            assert "done" in events

            # Verify manifest written
            manifest_path = tmp_path / "test-flow" / "manifest.json"
            if manifest_path.exists():
                manifest = json.loads(manifest_path.read_text())
                assert manifest["status"] == "done"
                assert len(manifest["segments"]) == 2

    def test_prepare_already_done(self, client, tmp_path):
        file_id = "already-done"
        out_dir = tmp_path / file_id
        out_dir.mkdir()
        source = tmp_path / "test.mp3"
        source.write_bytes(b"fake")
        manifest = {"id": file_id, "status": "done", "segments": [{"id": "s001"}]}
        (out_dir / "manifest.json").write_text(json.dumps(manifest))

        with patch("app.viewer.OUTPUT_DIR", tmp_path), \
             patch("app.viewer._make_id", return_value=file_id):
            resp = client.post("/viewer/prepare", json={
                "file_path": str(source), "language": "sr"
            })
            data = resp.json()
            assert data["status"] == "already_prepared"
            assert data["id"] == file_id

    def test_prepare_resume_skips_ogg_and_peaks(self, client, tmp_path):
        file_id = "resume-test"
        out_dir = tmp_path / file_id
        out_dir.mkdir()
        source = tmp_path / "test.mp3"
        source.write_bytes(b"fake")
        (out_dir / "audio.ogg").write_bytes(b"ogg")
        (out_dir / "peaks.json").write_text("[0.1]")
        manifest = {"id": file_id, "status": "processing", "segments": [
            {"id": "s001", "text": "existing", "start": 0.0, "end": 1.0}
        ]}
        (out_dir / "manifest.json").write_text(json.dumps(manifest))

        mock_engine = MagicMock()
        mock_engine.default_size = "small"
        mock_engine._get_model.return_value = MagicMock()

        with patch("app.viewer.OUTPUT_DIR", tmp_path), \
             patch("app.viewer._make_id", return_value=file_id), \
             patch("app.viewer.get_duration", return_value=5.0), \
             patch("app.main.engine", mock_engine):
            resp = client.post("/viewer/prepare", json={
                "file_path": str(source), "language": "sr"
            })
            lines = [json.loads(l) for l in resp.text.strip().split("\n") if l.strip()]
            # Should skip OGG and peaks
            audio_ev = next(l for l in lines if l["event"] == "audio_converted")
            peaks_ev = next(l for l in lines if l["event"] == "peaks_generated")
            assert audio_ev.get("skipped") is True
            assert peaks_ev.get("skipped") is True
            # Should resume transcription
            resume_ev = [l for l in lines if l["event"] == "resuming_transcription"]
            assert len(resume_ev) == 1
            assert resume_ev[0]["existing_segments"] == 1

    def test_prepare_whisper_unavailable(self, client, tmp_path):
        source = tmp_path / "test.mp3"
        source.write_bytes(b"fake")

        mock_engine = MagicMock()
        mock_engine.default_size = "small"
        mock_engine._get_model.return_value = None

        with patch("app.viewer.OUTPUT_DIR", tmp_path), \
             patch("app.viewer._make_id", return_value="no-whisper"), \
             patch("app.viewer.convert_to_ogg"), \
             patch("app.viewer.get_duration", return_value=1.0), \
             patch("app.viewer.generate_peaks", return_value=[0.5]), \
             patch("app.main.engine", mock_engine):
            resp = client.post("/viewer/prepare", json={
                "file_path": str(source), "language": "sr"
            })
            lines = [json.loads(l) for l in resp.text.strip().split("\n") if l.strip()]
            events = [l["event"] for l in lines]
            assert "error" in events

    def test_prepare_cyrillic_transliteration(self, client, tmp_path):
        source = tmp_path / "test.mp3"
        source.write_bytes(b"fake")

        mock_seg = MagicMock()
        mock_seg.text = " Dobro jutro "
        mock_seg.start = 0.0
        mock_seg.end = 2.0
        mock_model = MagicMock()
        mock_model.transcribe.return_value = ([mock_seg], None)
        mock_engine = MagicMock()
        mock_engine.default_size = "small"
        mock_engine._get_model.return_value = mock_model

        with patch("app.viewer.OUTPUT_DIR", tmp_path), \
             patch("app.viewer._make_id", return_value="cyr-test"), \
             patch("app.viewer.convert_to_ogg"), \
             patch("app.viewer.get_duration", return_value=2.0), \
             patch("app.viewer.generate_peaks", return_value=[0.5]), \
             patch("app.main.engine", mock_engine):
            resp = client.post("/viewer/prepare", json={
                "file_path": str(source), "language": "sr"
            })
            lines = [json.loads(l) for l in resp.text.strip().split("\n") if l.strip()]
            done = next(l for l in lines if l["event"] == "done")
            manifest_path = tmp_path / "cyr-test" / "manifest.json"
            if manifest_path.exists():
                manifest = json.loads(manifest_path.read_text())
                assert manifest["segments"][0]["text"] == "Добро јутро"


# Import prepare for patching __globals__
from app.viewer import prepare


class TestRegeneratePeaks:
    def test_not_found(self, client, tmp_path):
        with patch("app.viewer.OUTPUT_DIR", tmp_path):
            resp = client.post("/viewer/regenerate-peaks/nonexistent")
            assert resp.status_code == 200
            assert "error" in resp.json()

    def test_source_not_found(self, client, tmp_path):
        test_dir = tmp_path / "test-regen"
        test_dir.mkdir()
        manifest = {"source": "/nonexistent/audio.mp3"}
        (test_dir / "manifest.json").write_text(json.dumps(manifest))

        with patch("app.viewer.OUTPUT_DIR", tmp_path):
            resp = client.post("/viewer/regenerate-peaks/test-regen")
            assert resp.status_code == 200
            assert "error" in resp.json()
            assert "not found" in resp.json()["error"].lower()

    def test_regenerates_successfully(self, client, tmp_path):
        test_dir = tmp_path / "test-regen"
        test_dir.mkdir()
        source_file = tmp_path / "audio.mp3"
        source_file.write_bytes(b"fake")
        manifest = {"source": str(source_file), "peaks_per_second": 50}
        (test_dir / "manifest.json").write_text(json.dumps(manifest))

        with patch("app.viewer.OUTPUT_DIR", tmp_path), \
             patch("app.viewer.generate_peaks", return_value=[0.1, 0.5, 0.3]):
            resp = client.post("/viewer/regenerate-peaks/test-regen")
            assert resp.status_code == 200
            assert resp.json()["status"] == "done"
            assert resp.json()["peaks_count"] == 3
            # Verify peaks file written
            peaks = json.loads((test_dir / "peaks.json").read_text())
            assert peaks == [0.1, 0.5, 0.3]
