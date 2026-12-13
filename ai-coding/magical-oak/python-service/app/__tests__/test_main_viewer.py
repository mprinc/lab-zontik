"""Tests for main_viewer.py — viewer-only entrypoint."""

import pytest
from fastapi.testclient import TestClient


@pytest.fixture
def client():
    from app.main_viewer import app
    return TestClient(app)


class TestViewerOnly:
    def test_health(self, client):
        resp = client.get("/health")
        assert resp.status_code == 200
        data = resp.json()
        assert data["status"] == "ok"
        assert data["mode"] == "viewer-only"

    def test_viewer_list(self, client):
        resp = client.get("/viewer/list")
        assert resp.status_code == 200
        assert "items" in resp.json()

    def test_no_prepare_endpoint(self, client):
        resp = client.post("/viewer/prepare", json={"file_path": "/tmp/x.mp3"})
        # Should return 404 or 405 — prepare is not in viewer-only
        assert resp.status_code in (404, 405, 422)

    def test_no_transcribe_endpoint(self, client):
        resp = client.post("/transcribe", json={"file_path": "/tmp/x.mp3"})
        assert resp.status_code in (404, 405, 422)

    def test_no_models_endpoint(self, client):
        resp = client.get("/models")
        assert resp.status_code in (404, 405)
