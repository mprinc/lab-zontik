<!-- Synced with commit: 8723852 + uncommitted -->
# React Frontend

This UI renders two real-time transcript streams side by side, plus a **Transcription Viewer** for offline review with waveform player, normalized text, and LLM annotations. It connects to the TypeScript API and listens over WebSocket for transcript events.

## Run (local)
```bash
npm install
npm run dev
```

## Run (Docker)
```bash
docker build -t magical-oak-frontend .
docker run -p 8104:80 magical-oak-frontend
```

## Environment
Set these at build time if you want a non-default API target:
- `VITE_API_BASE_URL` (default: http://localhost:8101)
- `VITE_API_WS_URL` (default: ws://localhost:8101)

## Behavior
- The app creates two sessions (remote/local) on load.
- It opens WebSockets to `/ws/sessions/:id` and appends transcript events.
- If the API is unavailable, it switches to demo mode.
