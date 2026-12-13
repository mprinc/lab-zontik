<!-- Synced with commit: 46ca3c3 -->
# Magical Oak

Real-time, bidirectional speech translation for macOS with two concurrent audio streams. Also includes an offline **Transcription Viewer** for reviewing, normalizing, and annotating audio recordings.

## Docs
- `SPECIFICATION.md`
- `ARCHITECTURE.md`

## Services

| Service | Port | Description |
|---------|------|-------------|
| `python-service` | 8102 | Whisper transcription, viewer API, file processing |
| `api-service` | 8101 | Hono REST API + OpenAPI + OpenAI translation |
| `frontend` | 8103 | React UI — live streams + transcription viewer |

External dependencies (not part of this repo):
- **LLM Proxy** (port 5054) — routes LLM requests to Ollama/MLX/OpenAI for normalization and annotation
- **Ollama** (port 11434) — local LLM inference
- **MLX Server** (port 8080) — Apple Silicon optimized LLM inference

## Quick Start (local)
```bash
# Terminal 1 — Python/Whisper service
cd python-service
pip install -r requirements.txt
uvicorn app.main:app --host 0.0.0.0 --port 8102

# Terminal 2 — API service
cd ../api-service
npm install
npm run dev

# Terminal 3 — Frontend
cd ../frontend
npm install
npm run dev
```

Or use the tmux script: `source scripts/dev/tmux.sh`

### Viewer-only mode
```bash
source scripts/dev/tmux-viewer.sh   # ports 8112 (backend) + 8113 (frontend)
```

## Quick Start (Docker)
```bash
# Build
cd python-service && docker build -t magical-oak-whisper .
cd ../api-service && docker build -t magical-oak-api .
cd ../frontend && docker build -t magical-oak-frontend .

# Run
docker run -p 8102:8102 magical-oak-whisper

docker run -p 8101:8101 \
  -e PY_WS_URL=ws://host.docker.internal:8102/ws/transcribe \
  -e OPENAI_API_KEY=your_key \
  magical-oak-api

docker run -p 8104:80 magical-oak-frontend
```

## Features

### Live Streams
Real-time bilingual transcription and translation (DE↔EN) with TTS support.

### Transcription Viewer
Offline audio transcription with:
- **Whisper transcription** — multiple models (tiny → large-v3), Serbian Cyrillic transliteration
- **Waveform player** — wavesurfer.js with peaks, zoom, timeline, sticky compact mode
- **LLM normalization** — fix ASR errors using local LLMs (Ollama/MLX)
- **LLM annotation** — highlight key topics, decisions, actions using Markdown
- **Resume support** — all long-running operations can be interrupted and resumed
- **Segment navigation** — click to seek, auto-follow, copy to clipboard
- **Export** — Markdown (clipboard + file) and HTML with styled annotations
- **Viewer-only mode** — lightweight deployment without Whisper/LLM dependencies

### Testing
- **137 tests**, 96% code coverage (`PYTHONPATH=. pytest app/__tests__/ -v`)

## Notes
- Audio routing from Zoom or other apps is handled via virtual devices like Soundflower or BlackHole.
- Translation quality depends on the configured OpenAI model and network connectivity.
