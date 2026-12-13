"""@file Audio processing utilities — OGG conversion, peaks generation, duration.

@see app.viewer for usage in prepare and regenerate-peaks endpoints.
"""

import subprocess
from typing import List, Optional

import numpy as np


def convert_to_ogg(src: str, dst: str, start_sec: Optional[float] = None, end_sec: Optional[float] = None) -> None:
    """@brief Convert audio file to OGG Opus 48kbps mono via ffmpeg.

    @param src Source audio file path
    @param dst Destination OGG file path
    @param start_sec Optional start time for trimming
    @param end_sec Optional end time for trimming
    """
    cmd = ["ffmpeg", "-y"]
    if start_sec is not None:
        cmd += ["-ss", str(start_sec)]
    cmd += ["-i", src]
    if end_sec is not None:
        t_val = end_sec - (start_sec or 0)
        cmd += ["-t", str(t_val)]
    cmd += ["-c:a", "libopus", "-b:a", "48k", "-ac", "1", dst]
    subprocess.run(cmd, capture_output=True, check=True)


def generate_peaks(src: str, peaks_per_second: int) -> List[float]:
    """@brief Generate waveform peak data from audio file for wavesurfer visualization.

    Decodes audio to raw PCM via ffmpeg, then computes max absolute amplitude per chunk.

    @param src Audio file path
    @param peaks_per_second Number of peak values per second of audio
    @returns List of float values (0-1) representing peak amplitudes
    """
    sample_rate = 16000
    result = subprocess.run(
        ["ffmpeg", "-i", src, "-f", "s16le", "-ac", "1", "-ar", str(sample_rate), "-"],
        capture_output=True, check=True,
    )
    samples = np.frombuffer(result.stdout, dtype=np.int16).astype(np.float32)
    if len(samples) == 0:
        return []
    samples = samples / 32768.0
    duration_sec = len(samples) / sample_rate
    total_peaks = int(duration_sec * peaks_per_second)
    if total_peaks < 1:
        total_peaks = 1
    chunk_size = len(samples) // total_peaks
    if chunk_size < 1:
        chunk_size = 1
    peaks = []
    for i in range(total_peaks):
        start = i * chunk_size
        end = min(start + chunk_size, len(samples))
        chunk = samples[start:end]
        peaks.append(round(float(np.max(np.abs(chunk))), 4))
    return peaks


def get_duration(src: str) -> float:
    """@brief Get audio file duration in seconds via ffprobe.

    @param src Audio file path
    @returns Duration in seconds
    """
    result = subprocess.run(
        ["ffprobe", "-v", "quiet", "-show_entries", "format=duration",
         "-of", "default=noprint_wrappers=1:nokey=1", src],
        capture_output=True, check=True,
    )
    return float(result.stdout.strip())
