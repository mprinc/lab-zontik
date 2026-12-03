<!-- Synced with commit: 8723852 + uncommitted -->
# TypeScript API Service

This service exposes a typed REST API (OpenAPI + Swagger UI) and streams transcript events to the frontend. It also bridges to the Python Whisper service and calls OpenAI for translations.

## Run (local)
```bash
npm install
npm run dev
```

## Run (Docker)
```bash
docker build -t magical-oak-api .
docker run -p 8101:8101 \
  -e PY_WS_URL=ws://host.docker.internal:8102/ws/transcribe \
  -e OPENAI_API_KEY=your_key \
  magical-oak-api
```

## Environment
- `PORT` (default: 8101)
- `PY_WS_URL` (default: ws://localhost:8102/ws/transcribe)
- `OPENAI_API_KEY` (optional)
- `OPENAI_MODEL` (default: gpt-4o-mini)

## Key Endpoints
- `POST /sessions` create a session
- `POST /sessions/:id/audio` send audio chunk (base64)
- `GET /sessions/:id` session status
- `POST /translate` translate text via OpenAI
- `GET /docs` Swagger UI
- `GET /ws/sessions/:id` WebSocket stream to frontend

## Notes
- WebSocket clients receive JSON `transcript` events with translation results.
- If OpenAI is not configured, translation fields are `null`.
