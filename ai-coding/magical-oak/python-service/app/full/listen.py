"""@file Real-time audio capture and transcription via sounddevice.

@see app.main for global listener instance
"""

import queue
import threading
import time
from typing import Any, Dict, Optional

try:
    import sounddevice as sd
except Exception:
    sd = None


class ListenManager:
    """@brief Manages real-time audio capture from a sound device in a background thread."""

    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._thread: Optional[threading.Thread] = None
        self._stop_event = threading.Event()
        self._audio_queue: Optional[queue.Queue[bytes]] = None
        self._transcript_queue: Optional[queue.Queue[Dict[str, Any]]] = None
        self._config: Dict[str, Any] = {}
        self.running = False
        self.last_error: Optional[str] = None

    @property
    def transcript_queue(self) -> Optional[queue.Queue]:
        return self._transcript_queue

    @property
    def config(self) -> Dict[str, Any]:
        return dict(self._config)

    def start(self, config: Dict[str, Any], event_builder=None) -> Dict[str, Any]:
        """@brief Start listening on a sound device.

        @param config Device config (device, sampleRate, channels, chunkMs, sourceLang, streamId)
        @param event_builder Callable(audio_bytes, lang, rate, stream_id) -> List[event]
        @returns Status dict
        """
        with self._lock:
            if self.running:
                return {"status": "already_running", "config": self.config}
            if sd is None:
                return {"status": "error", "error": "sounddevice not installed"}

            self._stop_event = threading.Event()
            self._audio_queue = queue.Queue()
            self._transcript_queue = queue.Queue()
            self._config = config
            self._event_builder = event_builder
            self.last_error = None

            self._thread = threading.Thread(target=self._run, daemon=True)
            self._thread.start()
            self.running = True
            return {"status": "started", "config": self.config}

    def stop(self) -> Dict[str, Any]:
        """@brief Stop listening."""
        with self._lock:
            if not self.running:
                return {"status": "not_running"}
            self._stop_event.set()
            self.running = False
            return {"status": "stopping"}

    def _run(self) -> None:
        try:
            if sd is None:
                self.last_error = "sounddevice not installed"
                return

            device = self._config.get("device")
            sample_rate = int(self._config.get("sampleRate", 16000))
            channels = int(self._config.get("channels", 1))
            chunk_ms = int(self._config.get("chunkMs", 1000))
            source_lang = self._config.get("sourceLang")
            stream_id = self._config.get("streamId", "device")

            chunk_bytes = int(sample_rate * channels * 2 * (chunk_ms / 1000.0))
            buffer = bytearray()

            def callback(indata: bytes, _frames: int, _time: Any, status: Any) -> None:
                if self._audio_queue is not None:
                    self._audio_queue.put(bytes(indata))

            with sd.RawInputStream(
                samplerate=sample_rate,
                channels=channels,
                dtype="int16",
                device=device,
                callback=callback,
            ):
                while not self._stop_event.is_set():
                    if self._audio_queue is None:
                        time.sleep(0.1)
                        continue
                    try:
                        data = self._audio_queue.get(timeout=0.1)
                    except queue.Empty:
                        continue
                    buffer.extend(data)
                    while len(buffer) >= chunk_bytes and chunk_bytes > 0:
                        chunk = bytes(buffer[:chunk_bytes])
                        del buffer[:chunk_bytes]
                        if self._event_builder:
                            events = self._event_builder(
                                chunk, source_lang, sample_rate, stream_id
                            )
                            for event in events:
                                if self._transcript_queue is not None:
                                    self._transcript_queue.put(event)
        except Exception as exc:
            self.last_error = str(exc)
        finally:
            with self._lock:
                self.running = False
