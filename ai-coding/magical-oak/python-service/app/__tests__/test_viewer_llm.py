"""Tests for LLM batch processing and resume logic."""

import json
from pathlib import Path
from unittest.mock import patch, MagicMock

import pytest
from fastapi.testclient import TestClient

from app.viewer import router
from app.core.models import LLMBatchRequest


@pytest.fixture
def client():
    from fastapi import FastAPI
    app = FastAPI()
    app.include_router(router)
    return TestClient(app)


@pytest.fixture
def manifest_dir(tmp_path):
    """Create a manifest with segments for testing."""
    test_id = "llm-test"
    test_dir = tmp_path / test_id
    test_dir.mkdir()

    segments = [
        {"id": f"s{i+1:03d}", "text": f"Реченица број {i+1}.", "start": i * 2.0, "end": (i + 1) * 2.0}
        for i in range(25)
    ]
    manifest = {
        "id": test_id,
        "name": "LLM Test",
        "source": "/tmp/test.mp3",
        "language": "sr",
        "model": "large-v3",
        "status": "done",
        "duration_sec": 50.0,
        "segments": segments,
    }
    (test_dir / "manifest.json").write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    return tmp_path, test_id


class TestResumeLogic:
    def test_skips_already_processed(self, client, manifest_dir):
        data_dir, test_id = manifest_dir

        # Pre-fill first 10 segments with normalized_text
        manifest_path = data_dir / test_id / "manifest.json"
        manifest = json.loads(manifest_path.read_text())
        for i in range(10):
            manifest["segments"][i]["normalized_text"] = f"Нормализовано {i+1}."
        manifest_path.write_text(json.dumps(manifest, ensure_ascii=False, indent=2))

        with patch("app.full.llm_client.OUTPUT_DIR", data_dir), \
             patch("app.full.llm_client.llm_batch", return_value=["result"] * 10) as mock_batch:
            resp = client.post(
                f"/viewer/normalize/{test_id}",
                json={"batch_size": 10, "context_size": 5}
            )
            assert resp.status_code == 200
            lines = [json.loads(l) for l in resp.text.strip().split("\n") if l.strip()]

            start_event = lines[0]
            assert start_event["already_done"] == 10
            assert start_event["resuming_from"] == 10

            # Should only process remaining 15, not all 25
            assert mock_batch.call_count == 2  # batch 10-19, batch 20-24

    def test_force_reprocesses_all(self, client, manifest_dir):
        data_dir, test_id = manifest_dir

        # Pre-fill all segments
        manifest_path = data_dir / test_id / "manifest.json"
        manifest = json.loads(manifest_path.read_text())
        for seg in manifest["segments"]:
            seg["annotated_text"] = "already done"
        manifest_path.write_text(json.dumps(manifest, ensure_ascii=False, indent=2))

        with patch("app.full.llm_client.OUTPUT_DIR", data_dir), \
             patch("app.full.llm_client.llm_batch", return_value=["new"] * 10) as mock_batch:
            resp = client.post(
                f"/viewer/annotate/{test_id}",
                json={"batch_size": 10, "context_size": 5, "force": True}
            )
            assert resp.status_code == 200
            # Force clears all annotated_text, so should process all 25
            assert mock_batch.call_count == 3  # 0-9, 10-19, 20-24

    def test_checkpoint_saves_manifest(self, client, manifest_dir):
        data_dir, test_id = manifest_dir

        with patch("app.full.llm_client.OUTPUT_DIR", data_dir), \
             patch("app.full.llm_client.llm_batch", return_value=["normalized"] * 10):
            resp = client.post(
                f"/viewer/normalize/{test_id}",
                json={"batch_size": 10, "context_size": 5}
            )
            assert resp.status_code == 200

        # Verify manifest was saved with results
        manifest = json.loads((data_dir / test_id / "manifest.json").read_text())
        normalized_count = sum(1 for s in manifest["segments"] if "normalized_text" in s)
        assert normalized_count == 25


class TestAnnotateEndpoint:
    def test_annotate_uses_normalized_text(self, client, manifest_dir):
        data_dir, test_id = manifest_dir

        # Add normalized_text to segments
        manifest_path = data_dir / test_id / "manifest.json"
        manifest = json.loads(manifest_path.read_text())
        for seg in manifest["segments"]:
            seg["normalized_text"] = seg["text"] + " (normalized)"
        manifest_path.write_text(json.dumps(manifest, ensure_ascii=False, indent=2))

        with patch("app.full.llm_client.OUTPUT_DIR", data_dir), \
             patch("app.full.llm_client.llm_batch", return_value=["ann"] * 10) as mock_batch:
            resp = client.post(
                f"/viewer/annotate/{test_id}",
                json={"batch_size": 10, "context_size": 5}
            )
            assert resp.status_code == 200
            # Verify _llm_batch was called with text_field="normalized_text"
            call_args = mock_batch.call_args_list[0]
            assert call_args[1].get("text_field") or call_args[0][7] == "normalized_text"


class TestNormalizeEndpoint:
    def test_normalize_reads_text_field(self, client, manifest_dir):
        data_dir, test_id = manifest_dir

        with patch("app.full.llm_client.OUTPUT_DIR", data_dir), \
             patch("app.full.llm_client.llm_batch", return_value=["fixed"] * 10) as mock_batch:
            resp = client.post(
                f"/viewer/normalize/{test_id}",
                json={"batch_size": 10, "context_size": 5}
            )
            assert resp.status_code == 200
            call_args = mock_batch.call_args_list[0]
            assert call_args[1].get("text_field") or call_args[0][7] == "text"


class TestNotFound:
    def test_annotate_missing_id(self, client, tmp_path):
        with patch("app.full.llm_client.OUTPUT_DIR", tmp_path):
            resp = client.post("/viewer/annotate/nonexistent", json={})
            assert resp.status_code == 200
            assert "error" in resp.json()

    def test_normalize_missing_id(self, client, tmp_path):
        with patch("app.full.llm_client.OUTPUT_DIR", tmp_path):
            resp = client.post("/viewer/normalize/nonexistent", json={})
            assert resp.status_code == 200
            assert "error" in resp.json()
