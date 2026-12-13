<!-- Synced with commit: 46ca3c3 -->
# Magical Oak - Architecture

## High-Level Architecture
The system is split into three services, each in its own Docker image:
1. Python Whisper microservice (WebSocket API + Viewer API)
2. TypeScript API (Hono REST + OpenAPI, optional WS for streaming)
3. React frontend (live streams + transcription viewer)

This separation keeps audio/ML processing isolated, while the API layer owns orchestration, translation, and client-facing contracts.

## Components

### 1) Python Whisper Service (port 8102 full, 8112 viewer-only)
- Responsibilities:
  - Accept streaming audio over WebSocket.
  - Run Whisper transcription per stream (live) or per file (offline).
  - Optionally run speaker diarization and add speaker labels.
  - Emit transcript events (partial/final).
  - **Viewer API** — prepare, serve, normalize, and annotate transcriptions.
- Technology:
  - FastAPI WebSocket + REST
  - faster-whisper for transcription
  - optional pyannote.audio for diarization
  - ffmpeg for audio conversion (OGG Opus) and segment extraction
  - numpy for waveform peaks generation
  - httpx for LLM Proxy calls
- Modular structure:
  - `app/core/` — shared (viewer_routes, config, models, cyrillic) — both modes
  - `app/full/` — processing (whisper_engine, audio, llm_client, diarizer, listen) — full only
  - `app/main.py` — full entrypoint
  - `app/main_viewer.py` — viewer-only entrypoint (no heavy dependencies)
- Testing: 137 tests, 96% coverage

### 2) TypeScript API Service (port 8101, Hono)
- Responsibilities:
  - Expose REST endpoints and OpenAPI spec.
  - Manage sessions and stream configuration.
  - Forward audio to Python service.
  - Translate transcripts using OpenAI API.
  - Stream transcript/translation events to frontend (WS or SSE).
- Technology:
  - Hono + Zod + OpenAPI
  - @hono/node-ws for WebSocket
  - OpenAI SDK
  - WebSocket client to Python service

### 3) React Frontend (port 8103 full, 8113 viewer-only)
- Responsibilities:
  - **Live Streams**: Display two independent, real-time transcript timelines with TTS.
  - **Transcription Viewer**: Waveform player + clickable segment list with annotations.
  - **Export**: MD (clipboard + file) and HTML with styled annotations.
  - Handle reconnects gracefully.
- Technology:
  - React 18 + Vite + TypeScript
  - react-router-dom for navigation
  - wavesurfer.js for waveform rendering (peaks, regions, timeline plugins)

### 4) External: LLM Proxy (port 5054)
- Routes LLM completion requests to Ollama, MLX, or OpenAI.
- Used by viewer normalize and annotate endpoints.
- Not part of this repo — see pearl-oyster project.

## Data Flow

### Live Streaming (Per Stream)
1. Audio routing tool sends app audio or mic audio to the system.
2. API service accepts audio chunks via REST and forwards them to Python WS.
3. Python service transcribes and emits partial/final transcript events.
4. API service optionally calls OpenAI to translate each transcript.
5. API service pushes transcript + translation to frontend in real time.

### Offline Transcription (Viewer)
1. `POST /viewer/prepare` — transcribes audio file, generates OGG + peaks + manifest.
2. `POST /viewer/normalize/{id}` — LLM fixes ASR errors in each segment.
3. `POST /viewer/annotate/{id}` — LLM highlights key topics/actions/decisions.
4. Frontend loads manifest.json, renders waveform from peaks, displays segments.
5. All operations support resume (skip already-processed segments) and force restart.

## Viewer API (Python Service)

| Method | Path | Description |
|--------|------|-------------|
| POST | `/viewer/prepare` | Transcribe audio → OGG + peaks + manifest (streaming progress) |
| POST | `/viewer/normalize/{id}` | Fix ASR errors via LLM (streaming progress) |
| POST | `/viewer/annotate/{id}` | Annotate segments via LLM (streaming progress) |
| POST | `/viewer/regenerate-peaks/{id}` | Regenerate waveform peaks |
| GET | `/viewer/files/{id}/{file}` | Serve OGG/peaks/manifest (Range request support) |
| GET | `/viewer/list` | List all prepared transcriptions |

### Manifest structure
```json
{
  "id": "abc123",
  "name": "Meeting recording",
  "source": "/path/to/audio.mp3",
  "language": "sr",
  "model": "large-v3",
  "status": "done",
  "duration_sec": 3600,
  "audio_url": "/viewer/files/abc123/audio.ogg",
  "peaks_url": "/viewer/files/abc123/peaks.json",
  "segments": [
    {
      "id": "s001",
      "text": "Original ASR text",
      "normalized_text": "Corrected text",
      "annotated_text": "**Key topic** with *context*",
      "start": 0.0,
      "end": 5.2
    }
  ]
}
```

## REST API (Python Service)
- POST /transcribe — Transcribe an audio file from a local path.
- GET /models — List available Whisper models.
- POST /models/load — Pre-load a Whisper model.
- GET /health — Health check with model status.

## REST API (TypeScript Service)
- POST /sessions — Create a session and open a Python WS connection.
- POST /sessions/:id/audio — Accept base64 audio and forward to Python WS.
- GET /sessions/:id — Session status.
- POST /translate — Translate text via OpenAI API.
- GET /docs — Swagger UI for OpenAPI.

## WebSocket Protocol (Python Service)
### Client -> Server
- start: `{"type":"start","streamId":"remote","sourceLang":"de","sampleRate":16000,"diarization":false}`
- audio: `{"type":"audio","audioBase64":"..."}`
- flush: `{"type":"flush"}`

### Server -> Client
- transcript: `{"type":"transcript","streamId":"remote","text":"...","isFinal":true,"speaker":"speaker_1","startMs":1200,"endMs":3400}`

## Deployment
- 3 Dockerfiles, one per service.
- Port range: 8101-8104 (API, Python, Frontend dev, Frontend Docker).
- tmux dev script: `scripts/dev/tmux.sh`
