"""@file Speaker diarization using pyannote.audio (stubbed).

@see app.main for global diarizer instance
"""

import os
from typing import Optional


class Diarizer:
    """@brief Speaker diarization — currently stubbed, returns 'unknown' unless enabled."""

    def __init__(self) -> None:
        self.enabled = os.getenv("DIARIZATION", "0") == "1"
        self.pipeline = None
        self.load_error: Optional[str] = None
        if self.enabled:
            token = os.getenv("PYANNOTE_TOKEN")
            if not token:
                self.load_error = "PYANNOTE_TOKEN missing"
                return
            try:
                from pyannote.audio import Pipeline
                self.pipeline = Pipeline.from_pretrained(
                    "pyannote/speaker-diarization", use_auth_token=token
                )
            except Exception as exc:
                self.load_error = str(exc)
                self.pipeline = None

    def label(self, _audio_bytes: bytes) -> str:
        """@brief Get speaker label for audio chunk.

        @param _audio_bytes Audio data (unused in stub)
        @returns Speaker label string
        """
        if not self.enabled or self.pipeline is None:
            return "unknown"
        return "speaker_1"
