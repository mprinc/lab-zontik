# Magical Oak

Real-time, bidirectional speech translation for macOS with two concurrent audio streams.

## Docs
- `SPECIFICATION.md`
- `ARCHITECTURE.md`

## Services
- `python-service` - Whisper WebSocket microservice
- `api-service` - Hono REST API + OpenAPI + OpenAI translation
- `frontend` - React UI with two live streams

## Quick Start (local)
```bash
# Terminal 1
cd python-service
pip install -r requirements.txt
uvicorn app.main:app --host 0.0.0.0 --port 8002

# Terminal 2
cd ../api-service
npm install
npm run dev

# Terminal 3
cd ../frontend
npm install
npm run dev
```

## Quick Start (Docker)
```bash
# Build
cd python-service && docker build -t magical-oak-whisper .
cd ../api-service && docker build -t magical-oak-api .
cd ../frontend && docker build -t magical-oak-frontend .

# Run

docker run -p 8002:8002 magical-oak-whisper

docker run -p 8001:8001 \
  -e PY_WS_URL=ws://host.docker.internal:8002/ws/transcribe \
  -e OPENAI_API_KEY=your_key \
  magical-oak-api

docker run -p 8004:80 magical-oak-frontend
```

## Notes
- Audio routing from Zoom or other apps is handled via virtual devices like Soundflower or BlackHole.
- Translation quality depends on the configured OpenAI model and network connectivity.
