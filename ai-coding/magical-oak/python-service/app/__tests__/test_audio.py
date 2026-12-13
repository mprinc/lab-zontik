"""Tests for full/audio.py — convert_to_ogg, generate_peaks, get_duration."""

import subprocess
from unittest.mock import patch, MagicMock

import numpy as np
import pytest

from app.full.audio import convert_to_ogg, generate_peaks, get_duration


class TestConvertToOgg:
    def test_basic_conversion(self):
        with patch("app.full.audio.subprocess.run") as mock_run:
            convert_to_ogg("/tmp/in.mp3", "/tmp/out.ogg")
            mock_run.assert_called_once()
            cmd = mock_run.call_args[0][0]
            assert "ffmpeg" in cmd
            assert "-c:a" in cmd
            assert "libopus" in cmd
            assert "/tmp/in.mp3" in cmd
            assert "/tmp/out.ogg" in cmd

    def test_with_start_sec(self):
        with patch("app.full.audio.subprocess.run") as mock_run:
            convert_to_ogg("/tmp/in.mp3", "/tmp/out.ogg", start_sec=30.0)
            cmd = mock_run.call_args[0][0]
            ss_idx = cmd.index("-ss")
            assert cmd[ss_idx + 1] == "30.0"

    def test_with_start_and_end(self):
        with patch("app.full.audio.subprocess.run") as mock_run:
            convert_to_ogg("/tmp/in.mp3", "/tmp/out.ogg", start_sec=30.0, end_sec=90.0)
            cmd = mock_run.call_args[0][0]
            t_idx = cmd.index("-t")
            assert cmd[t_idx + 1] == "60.0"  # end - start

    def test_with_only_end(self):
        with patch("app.full.audio.subprocess.run") as mock_run:
            convert_to_ogg("/tmp/in.mp3", "/tmp/out.ogg", end_sec=60.0)
            cmd = mock_run.call_args[0][0]
            t_idx = cmd.index("-t")
            assert cmd[t_idx + 1] == "60.0"
            assert "-ss" not in cmd


class TestGeneratePeaks:
    def test_generates_peaks_from_pcm(self):
        # Simulate 1 second of 16kHz audio
        samples = np.sin(np.linspace(0, 2 * np.pi * 440, 16000)).astype(np.float32)
        pcm_bytes = (samples * 32768).astype(np.int16).tobytes()

        mock_result = MagicMock()
        mock_result.stdout = pcm_bytes

        with patch("app.full.audio.subprocess.run", return_value=mock_result):
            peaks = generate_peaks("/tmp/test.ogg", 10)
            assert len(peaks) == 10
            assert all(0 <= p <= 1.0 for p in peaks)

    def test_empty_audio_returns_empty(self):
        mock_result = MagicMock()
        mock_result.stdout = b""

        with patch("app.full.audio.subprocess.run", return_value=mock_result):
            peaks = generate_peaks("/tmp/empty.ogg", 100)
            assert peaks == []

    def test_peaks_per_second_affects_count(self):
        # 2 seconds of audio
        samples = np.zeros(32000, dtype=np.int16)
        mock_result = MagicMock()
        mock_result.stdout = samples.tobytes()

        with patch("app.full.audio.subprocess.run", return_value=mock_result):
            peaks = generate_peaks("/tmp/test.ogg", 50)
            assert len(peaks) == 100  # 2 sec * 50 pps


class TestGeneratePeaksEdgeCases:
    def test_very_short_audio(self):
        """Cover chunk_size < 1 branch (audio.py:52,55)."""
        samples = np.array([100, -100], dtype=np.int16)
        mock_result = MagicMock()
        mock_result.stdout = samples.tobytes()

        with patch("app.full.audio.subprocess.run", return_value=mock_result):
            peaks = generate_peaks("/tmp/short.ogg", 1000)
            # 2 samples at 16kHz = 0.000125s, 1000 pps => 0 peaks, clamped to 1
            assert len(peaks) >= 1


class TestGetDuration:
    def test_parses_duration(self):
        mock_result = MagicMock()
        mock_result.stdout = b"123.456\n"

        with patch("app.full.audio.subprocess.run", return_value=mock_result):
            duration = get_duration("/tmp/test.ogg")
            assert duration == 123.456

    def test_calls_ffprobe(self):
        mock_result = MagicMock()
        mock_result.stdout = b"60.0\n"

        with patch("app.full.audio.subprocess.run", return_value=mock_result) as mock_run:
            get_duration("/tmp/test.ogg")
            cmd = mock_run.call_args[0][0]
            assert "ffprobe" in cmd
            assert "/tmp/test.ogg" in cmd
