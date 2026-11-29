# Magical Oak - Architecture

## High-Level Architecture
The system is split into three services, each in its own Docker image:
1. Python Whisper microservice (WebSocket API)
2. TypeScript API (Hono REST + OpenAPI, optional WS for streaming)
3. React frontend

This separation keeps audio/ML processing isolated, while the API layer owns orchestration, translation, and client-facing contracts.

## Components
### 1) Python Whisper Service
- Responsibilities:
  - Accept streaming audio over WebSocket.
  - Run Whisper transcription per stream.
  - Optionally run speaker diarization and add speaker labels.
  - Emit transcript events (partial/final).
- Technology:
  - FastAPI WebSocket
  - faster-whisper for transcription
  - optional pyannote.audio for diarization

### 2) TypeScript API Service (Hono)
- Responsibilities:
  - Expose REST endpoints and OpenAPI spec.
  - Manage sessions and stream configuration.
  - Forward audio to Python service.
  - Translate transcripts using OpenAI API.
  - Stream transcript/translation events to frontend (WS or SSE).
- Technology:
  - Hono + Zod + OpenAPI
  - OpenAI SDK
  - WebSocket client to Python service

### 3) React Frontend
- Responsibilities:
  - Display two independent, real-time transcript timelines.
  - Show translation results and diarization labels.
  - Handle reconnects gracefully.

## Data Flow (Per Stream)
1. Audio routing tool sends app audio or mic audio to the system.
2. API service accepts audio chunks via REST and forwards them to Python WS.
3. Python service transcribes and emits partial/final transcript events.
4. API service optionally calls OpenAI to translate each transcript.
5. API service pushes transcript + translation to frontend in real time.

## WebSocket Protocol (Python Service)
### Client -> Server
- start
  - {"type":"start","streamId":"remote","sourceLang":"de","sampleRate":16000,"diarization":false}
- audio
  - {"type":"audio","audioBase64":"..."}
- flush
  - {"type":"flush"}

### Server -> Client
- transcript
  - {
      "type":"transcript",
      "streamId":"remote",
      "text":"...",
      "isFinal":true,
      "speaker":"speaker_1",
      "startMs":1200,
      "endMs":3400
    }

## REST API (Python Service)
- POST /transcribe
  - Transcribe an audio file (MP3/WAV/etc.) from a local path. Returns text with optional sentence/word timestamps. Output as JSON response or written to a `.json` file next to the source.

## REST API (TypeScript Service)
- POST /sessions
  - Create a session and open a Python WS connection.
- POST /sessions/:id/audio
  - Accept base64 audio and forward to Python WS.
- GET /sessions/:id
  - Session status.
- POST /translate
  - Translate text via OpenAI API.
- GET /docs
  - Swagger UI for OpenAPI.

## Frontend Streaming
- Preferred: WebSocket from API service to receive events.
- Event payloads include transcript text, translation, timestamp, and speaker.

## Deployment
- 3 Dockerfiles, one per service.
- Optional docker-compose to orchestrate networking and environment variables.

## Security and Privacy
- Audio and transcripts stay local until translation calls are made.
- OpenAI API calls are opt-in via environment configuration.
- No persistent storage in the initial version.

## Scaling Notes
- Multiple sessions supported by API service memory map.
- Python service can scale horizontally if needed (one WS per stream).
