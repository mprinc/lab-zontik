"""Tests for full/listen.py — ListenManager."""

from unittest.mock import patch, MagicMock

from app.full.listen import ListenManager


class TestListenManagerInit:
    def test_initial_state(self):
        lm = ListenManager()
        assert lm.running is False
        assert lm.transcript_queue is None
        assert lm.config == {}
        assert lm.last_error is None

    def test_stop_when_not_running(self):
        lm = ListenManager()
        result = lm.stop()
        assert result["status"] == "not_running"


class TestListenManagerStart:
    def test_start_without_sounddevice(self):
        with patch("app.full.listen.sd", None):
            lm = ListenManager()
            result = lm.start({"device": 0})
            assert result["status"] == "error"
            assert "sounddevice" in result["error"]

    def test_start_already_running(self):
        lm = ListenManager()
        lm.running = True
        result = lm.start({"device": 0})
        assert result["status"] == "already_running"

    def test_start_creates_queues(self):
        mock_sd = MagicMock()
        with patch("app.full.listen.sd", mock_sd):
            lm = ListenManager()
            result = lm.start({"device": 0, "sampleRate": 16000})
            assert result["status"] == "started"
            assert lm.running is True
            assert lm.transcript_queue is not None
            assert lm.config["device"] == 0
            lm.stop()


class TestListenManagerStop:
    def test_stop_sets_event(self):
        mock_sd = MagicMock()
        with patch("app.full.listen.sd", mock_sd):
            lm = ListenManager()
            lm.start({"device": 0})
            result = lm.stop()
            assert result["status"] == "stopping"
            assert lm.running is False


class TestListenManagerConfig:
    def test_config_returns_copy(self):
        lm = ListenManager()
        lm._config = {"a": 1}
        c = lm.config
        c["a"] = 2
        assert lm._config["a"] == 1  # original unchanged
