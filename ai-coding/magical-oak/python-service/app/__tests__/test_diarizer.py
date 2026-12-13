"""Tests for full/diarizer.py — Diarizer."""

import os
from unittest.mock import patch, MagicMock

from app.full.diarizer import Diarizer


class TestDiarizer:
    def test_disabled_by_default(self):
        d = Diarizer()
        assert d.enabled is False
        assert d.pipeline is None
        assert d.load_error is None

    def test_label_returns_unknown_when_disabled(self):
        d = Diarizer()
        assert d.label(b"audio") == "unknown"

    def test_enabled_without_token(self):
        with patch.dict(os.environ, {"DIARIZATION": "1"}, clear=False):
            # Remove PYANNOTE_TOKEN if set
            env = os.environ.copy()
            env.pop("PYANNOTE_TOKEN", None)
            with patch.dict(os.environ, env, clear=True):
                with patch.dict(os.environ, {"DIARIZATION": "1"}):
                    d = Diarizer()
                    assert d.enabled is True
                    assert d.load_error == "PYANNOTE_TOKEN missing"
                    assert d.label(b"") == "unknown"

    def test_enabled_with_token_import_fails(self):
        with patch.dict(os.environ, {"DIARIZATION": "1", "PYANNOTE_TOKEN": "test-token"}):
            # pyannote not installed — import will fail
            d = Diarizer()
            assert d.enabled is True
            # Either loads successfully or has error (depends on pyannote availability)
            if d.pipeline is None:
                assert d.load_error is not None

    def test_label_returns_speaker_1_when_pipeline_exists(self):
        d = Diarizer()
        d.enabled = True
        d.pipeline = MagicMock()  # Fake pipeline
        assert d.label(b"audio") == "speaker_1"
