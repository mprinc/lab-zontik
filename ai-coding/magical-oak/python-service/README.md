<!-- Synced with commit: 46ca3c3 -->
# Python Whisper Service

This service exposes a WebSocket API for streaming audio transcription, plus a Viewer API for offline transcription, normalization, and annotation.

For installation options (venv vs conda), see `../INSTALL.md`. It uses Whisper via `faster-whisper` and can optionally add diarization labels.

## Run (local)
```bash
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt

# optional: load env vars
cp .env.example .env
set -a; source .env; set +a

uvicorn app.main:app --host 0.0.0.0 --port 8102
```

## Run (Docker)

https://huggingface.co/settings/tokens
create and set `HF_TOKEN` in your shell before building/running.

```bash
# set token in env
export HF_TOKEN=<your_huggingface_token_here>
# build and run
docker build -t magical-oak-whisper .
docker run -p 8102:8102 \
  -e WHISPER_MODEL=small \
  -e WHISPER_DEVICE=cpu \
  -e WHISPER_COMPUTE=int8 \
  -e DIARIZATION=0 \
  magical-oak-whisper
```

## Environment
- `INPUT_DEVICE` (optional: device index or name for server-side listening)
- `INPUT_SAMPLE_RATE` (default: 16000)
- `INPUT_CHANNELS` (default: 1)
- `INPUT_CHUNK_MS` (default: 1000)
- `INPUT_SOURCE_LANG` (optional)
- `INPUT_STREAM_ID` (default: device)
- `WHISPER_MODEL` (default: `small`)
- `WHISPER_DEVICE` (default: `cpu`)
- `WHISPER_COMPUTE` (default: `int8`)
- `DIARIZATION` (default: `0`)
- `PYANNOTE_TOKEN` (required if diarization is enabled)

Optional diarization install:
```bash
pip install pyannote.audio
```

## Troubleshooting

- Server-side listening uses `sounddevice` (PortAudio). On macOS: `brew install portaudio`.
- If `ffmpeg -f avfoundation` fails with `Cannot use <device>`, grant mic access: 
  System Settings → Privacy & Security → Microphone, then enable Terminal (or your shell app).
- Close apps that might be holding the mic (Zoom/Teams/Meet), then retry.

- `faster-whisper` depends on PyAV, which may require `pkg-config` and FFmpeg. On macOS: `brew install ffmpeg pkg-config`.
- Python 3.13 may not have prebuilt PyAV wheels yet. If installs fail, use Python 3.10–3.12 or ensure build deps are present.

## Available models

```bash
curl http://localhost:8102/models
```

Returns all Whisper models with size, parameters, relative speed, and whether each is currently loaded in memory:

| Model | Params | Size | Relative Speed | Note |
|-------|--------|------|----------------|------|
| `tiny` | 39M | 75 MB | 32x | Fastest, lowest accuracy |
| `base` | 74M | 142 MB | 16x | Fast, slightly better than tiny |
| `small` | 244M | 466 MB | 6x | Good balance of speed and accuracy |
| `medium` | 769M | 1.5 GB | 2x | High accuracy, good for most languages |
| `large-v3` | 1550M | 3.1 GB | 1x | Best accuracy, recommended for production |

Also available: `distil-large-v3` (2-3x faster, nearly same accuracy), `.en` variants (English-only), `large-v1`, `large-v2`.

Models are loaded lazily on first use and cached. Pass `"model": "<name>"` in `/transcribe` to choose.

### Pre-load or add a custom model: `POST /models/load`

```bash
# pre-load a known model (avoids waiting on first transcribe call)
curl -X POST http://localhost:8102/models/load \
  -H 'Content-Type: application/json' \
  -d '{"model": "large-v3"}'

# load a custom HuggingFace model
curl -X POST http://localhost:8102/models/load \
  -H 'Content-Type: application/json' \
  -d '{"model": "Systran/faster-whisper-large-v3"}'
```

Once loaded, the model appears in `GET /models` and can be used in `/transcribe` via `"model": "<name>"`.

## Viewer-only mode

Lightweight deployment without Whisper/numpy/httpx — serves only pre-processed transcriptions:

```bash
uvicorn app.main_viewer:app --host 0.0.0.0 --port 8112
```

Minimal dependencies: `pip install -r requirements-viewer.txt`

## Testing

```bash
PYTHONPATH=. pytest app/__tests__/ -v
```

137 tests, 96% coverage. Coverage report: `PYTHONPATH=. coverage run --source=app -m pytest && coverage report`

## Health check

```bash
curl http://localhost:8102/health
```


## Test with real voice (BlackHole on macOS)

These steps assume you already have BlackHole installed and your macOS input/output routing set up.

### 1) Record a short clip from BlackHole

Find the BlackHole device index:
```bash
ffmpeg -f avfoundation -list_devices true -i ""
```
Then record ~5 seconds of audio (replace `A` with the BlackHole **audio** index from the list).\nAVFoundation input format is `video_index:audio_index`, so use `:A` for audio-only: 
```bash
ffmpeg -f avfoundation -i ":A" -t 5 -ar 16000 -ac 1 -f s16le -acodec pcm_s16le /tmp/voice.pcm
```
(Equivalent: `ffmpeg -f avfoundation -i "none:A" ...`)

You need to enable microphone access for Terminal in **System Settings → Privacy & Security → Microphone** for the terminal app you use.

### 2) Send the audio over WebSocket
```bash
python - <<'PYCODE'
import asyncio
import base64
import json
import pathlib

import websockets

audio = pathlib.Path("/tmp/voice.pcm").read_bytes()

async def main():
    async with websockets.connect("ws://localhost:8102/ws/transcribe") as ws:
        await ws.send(json.dumps({
            "type": "start",
            "streamId": "local",
            "sourceLang": "en",
            "sampleRate": 16000,
            "diarization": False
        }))
        await ws.send(json.dumps({
            "type": "audio",
            "audioBase64": base64.b64encode(audio).decode("utf-8")
        }))
        await ws.send(json.dumps({"type": "flush"}))
        for _ in range(3):
            print(await ws.recv())

asyncio.run(main())
PYCODE
```

### Quick sanity check without audio
```bash
python - <<'PYCODE'
import asyncio
import json
import websockets

async def main():
    async with websockets.connect("ws://localhost:8102/ws/transcribe") as ws:
        await ws.send(json.dumps({"type": "start", "streamId": "local"}))
        await ws.send(json.dumps({"type": "text", "text": "hello from client"}))
        print(await ws.recv())

asyncio.run(main())
PYCODE
```


## Transcribe a file (REST)

Transcribe an audio file (MP3, WAV, FLAC, OGG, etc.) and get text back as JSON or written to a file.

### `POST /transcribe`

| Field | Default | Description |
|-------|---------|-------------|
| `file_path` | *(required)* | Absolute path to the audio file |
| `language` | `"sr"` | Source language code |
| `timestamps` | `"none"` | `none` = text only, `sentences` = segment start/end, `words` = + per-word times |
| `output` | `"json"` | `json` = return response, `file` = write `.json` next to the source, `stream` = NDJSON stream with progress |
| `start_sec` | `null` | Start time in seconds (omit to start from beginning) |
| `end_sec` | `null` | End time in seconds (omit to go to the end) |
| `model` | `null` | Whisper model: `tiny`, `base`, `small`, `medium`, `large-v3`. Defaults to `WHISPER_MODEL` env (now `large-v3`) |

### Examples

```bash
# text only
curl -X POST http://localhost:8102/transcribe \
  -H 'Content-Type: application/json' \
  -d '{"file_path": "/tmp/meeting.mp3", "language": "sr"}'

# sentence timestamps, save to /tmp/meeting.json
curl -X POST http://localhost:8102/transcribe \
  -H 'Content-Type: application/json' \
  -d '{"file_path": "/tmp/meeting.mp3", "language": "sr", "timestamps": "sentences", "output": "file"}'

# word-level timestamps
curl -X POST http://localhost:8102/transcribe \
  -H 'Content-Type: application/json' \
  -d '{"file_path": "/tmp/meeting.mp3", "language": "sr", "timestamps": "words"}'

# extract only 30s-90s of the file
curl -X POST http://localhost:8102/transcribe \
  -H 'Content-Type: application/json' \
  -d '{"file_path": "/tmp/meeting.mp3", "language": "sr", "timestamps": "sentences", "start_sec": 30, "end_sec": 90}'

# streaming with progress (NDJSON, one event per line)
curl -N -X POST http://localhost:8102/transcribe \
  -H 'Content-Type: application/json' \
  -d '{"file_path": "/tmp/meeting.mp3", "language": "sr", "timestamps": "sentences", "output": "stream"}'
```

### Response examples

**`timestamps: "none"`**
```json
{"file": "/tmp/meeting.mp3", "language": "sr", "segments": [
  {"text": "Добар дан свима."}
]}
```

**`timestamps: "sentences"`**
```json
{"segments": [{"text": "Добар дан свима.", "start": 0.0, "end": 1.52}]}
```

**`timestamps: "words"`**
```json
{"segments": [{"text": "Добар дан свима.", "start": 0.0, "end": 1.52,
  "words": [{"word": "Добар", "start": 0.0, "end": 0.32},
             {"word": "дан", "start": 0.32, "end": 0.58},
             {"word": "свима.", "start": 0.58, "end": 1.52}]}]}
```

**`output: "file"`** — writes JSON next to the audio file and returns:
```json
{"status": "written", "output_path": "/tmp/meeting.json"}
```

**`output: "stream"`** — NDJSON stream, one event per line. Use `curl -N` to see lines as they arrive:
```
{"event": "start", "file": "/tmp/meeting.mp3", "model": "large-v3", "language": "sr"}
{"event": "model_loaded", "elapsed_sec": 1.4}
{"event": "audio_ready", "elapsed_sec": 1.5}
{"event": "segment", "index": 1, "text": "Добар дан свима.", "start": 0.0, "end": 1.52}
{"event": "segment", "index": 2, "text": "Данас причамо о пројекту.", "start": 1.8, "end": 3.9}
{"event": "done", "total_segments": 2, "elapsed_sec": 12.3}
```

## Listen directly to a sound device (server-side)
Instead of pushing audio from a client, the service can capture audio from a local device.

### 1) List devices
```bash
curl http://localhost:8102/devices
```

### 2) Start listening (API)
Pick a device `index` from `/devices` (or use a device name), then:
```bash
curl -X POST http://localhost:8102/listen/start   -H 'Content-Type: application/json'   -d '{
    "device": 2,
    "sampleRate": 16000,
    "channels": 1,
    "chunkMs": 1000,
    "sourceLang": "en",
    "streamId": "device"
  }'
```

### 3) Receive transcripts
```bash
python - <<'PYCODE'
import asyncio
import websockets

async def main():
    async with websockets.connect("ws://localhost:8102/ws/listen") as ws:
        while True:
            print(await ws.recv())

asyncio.run(main())
PYCODE
```

### 4) Stop listening
```bash
curl -X POST http://localhost:8102/listen/stop
```

## WebSocket Protocol
Connect to `ws://localhost:8102/ws/transcribe`.

### Start
```json
{"type":"start","streamId":"remote","sourceLang":"de","sampleRate":16000,"diarization":false}
```

### Audio chunk
```json
{"type":"audio","audioBase64":"..."}
```

### Flush
```json
{"type":"flush"}
```

### Transcript event
```json
{
  "type":"transcript",
  "streamId":"remote",
  "text":"...",
  "isFinal":true,
  "speaker":"speaker_1",
  "startMs":1200,
  "endMs":3400
}
```

## Notes
- Audio input is expected as PCM s16le. Chunk size is controlled by the client.
- If Whisper cannot be loaded, the service emits mock transcripts for testing and `/health` reports the load error.
