"""Tests for viewer read-only routes: serve_file, list_prepared."""

import json
import os
import tempfile
from pathlib import Path
from unittest.mock import patch

import pytest
from fastapi.testclient import TestClient

from app.core.viewer_routes import router
from app.core.config import OUTPUT_DIR


@pytest.fixture
def client():
    from fastapi import FastAPI
    app = FastAPI()
    app.include_router(router)
    return TestClient(app)


@pytest.fixture
def temp_viewer_data(tmp_path):
    """Create a temporary viewer_data structure with a test manifest."""
    test_id = "test123"
    test_dir = tmp_path / test_id
    test_dir.mkdir()

    manifest = {
        "id": test_id,
        "name": "Test Recording",
        "source": "/tmp/test.mp3",
        "language": "sr",
        "model": "large-v3",
        "status": "done",
        "duration_sec": 60.0,
        "audio_url": f"/viewer/files/{test_id}/audio.ogg",
        "peaks_url": f"/viewer/files/{test_id}/peaks.json",
        "peaks_per_second": 100,
        "segments": [
            {"id": "s001", "text": "Тест реченица.", "start": 0.0, "end": 2.5},
            {"id": "s002", "text": "Друга реченица.", "start": 2.5, "end": 5.0,
             "normalized_text": "Друга исправљена реченица.",
             "annotated_text": "**Друга** исправљена *реченица*."},
        ],
    }
    (test_dir / "manifest.json").write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    (test_dir / "audio.ogg").write_bytes(b"fake-ogg-data")
    (test_dir / "peaks.json").write_text("[0.1, 0.5, 0.3]")

    return tmp_path, test_id, manifest


class TestListPrepared:
    def test_empty_list(self, client, tmp_path):
        with patch("app.core.viewer_routes.OUTPUT_DIR", tmp_path):
            resp = client.get("/viewer/list")
            assert resp.status_code == 200
            assert resp.json() == {"items": []}

    def test_list_with_items(self, client, temp_viewer_data):
        data_dir, test_id, manifest = temp_viewer_data
        with patch("app.core.viewer_routes.OUTPUT_DIR", data_dir):
            resp = client.get("/viewer/list")
            assert resp.status_code == 200
            items = resp.json()["items"]
            assert len(items) == 1
            assert items[0]["id"] == test_id
            assert items[0]["name"] == "Test Recording"
            assert items[0]["status"] == "done"
            assert items[0]["language"] == "sr"
            assert items[0]["model"] == "large-v3"

    def test_list_excludes_dirs_without_manifest(self, client, tmp_path):
        (tmp_path / "no-manifest").mkdir()
        with patch("app.core.viewer_routes.OUTPUT_DIR", tmp_path):
            resp = client.get("/viewer/list")
            assert resp.json()["items"] == []


class TestServeFile:
    def test_serve_manifest(self, client, temp_viewer_data):
        data_dir, test_id, manifest = temp_viewer_data
        with patch("app.core.viewer_routes.OUTPUT_DIR", data_dir):
            resp = client.get(f"/viewer/files/{test_id}/manifest.json")
            assert resp.status_code == 200
            data = resp.json()
            assert data["id"] == test_id
            assert len(data["segments"]) == 2

    def test_serve_audio(self, client, temp_viewer_data):
        data_dir, test_id, _ = temp_viewer_data
        with patch("app.core.viewer_routes.OUTPUT_DIR", data_dir):
            resp = client.get(f"/viewer/files/{test_id}/audio.ogg")
            assert resp.status_code == 200
            assert resp.content == b"fake-ogg-data"

    def test_serve_peaks(self, client, temp_viewer_data):
        data_dir, test_id, _ = temp_viewer_data
        with patch("app.core.viewer_routes.OUTPUT_DIR", data_dir):
            resp = client.get(f"/viewer/files/{test_id}/peaks.json")
            assert resp.status_code == 200
            assert resp.json() == [0.1, 0.5, 0.3]

    def test_serve_nonexistent_file(self, client, temp_viewer_data):
        data_dir, test_id, _ = temp_viewer_data
        with patch("app.core.viewer_routes.OUTPUT_DIR", data_dir):
            resp = client.get(f"/viewer/files/{test_id}/nope.txt")
            assert resp.status_code == 200  # returns JSON error
            assert "error" in resp.json()

    def test_serve_nonexistent_id(self, client, tmp_path):
        with patch("app.core.viewer_routes.OUTPUT_DIR", tmp_path):
            resp = client.get("/viewer/files/bad-id/manifest.json")
            assert resp.status_code == 200
            assert "error" in resp.json()
