# Magic-Oak Viewer — Installation & Setup

Lightweight viewer for pre-processed transcriptions. No Whisper, no LLM, no heavy dependencies.

## 1. Clone the repo

```bash
git clone <repo-url> magic-oak-viewer
cd magic-oak-viewer
```

## 2. Install backend (Python)

Only `fastapi` + `uvicorn` needed — no numpy, whisper, httpx.

```bash
cd python-service
python -m venv .venv
source .venv/bin/activate
pip install -r requirements-viewer.txt
```

## 3. Install frontend

```bash
cd ../frontend
npm install
```

## 4. Import transcription data

Viewer reads from `python-service/viewer_data/`. Each transcription is a folder with 3 files.

### From a full Magic-Oak instance

On the **full** machine, list available transcriptions:

```bash
curl http://localhost:8102/viewer/list
```

Copy the data folders:

```bash
# Copy ALL transcriptions
cp -r /path/to/full/magic-oak/python-service/viewer_data/* \
      /path/to/viewer/magic-oak/python-service/viewer_data/

# Or copy a specific one (by ID)
cp -r /path/to/full/magic-oak/python-service/viewer_data/048c85340c77 \
      /path/to/viewer/magic-oak/python-service/viewer_data/
```

Each folder contains:

| File | Size | Description |
|------|------|-------------|
| `manifest.json` | ~1-5 MB | Segments with text, normalized_text, annotated_text, timestamps |
| `audio.ogg` | ~10-50 MB | Audio (OGG Opus 48kbps mono) |
| `peaks.json` | ~1-3 MB | Waveform peaks for visualization |

### From external sources

Create the folder structure manually:

```
python-service/viewer_data/<unique-id>/
├── manifest.json
├── audio.ogg
└── peaks.json
```

See `ARCHITECTURE.md` for the manifest JSON schema.

## 5. Run

### Option A: tmux script (recommended)

```bash
source scripts/dev/tmux-viewer.sh
```

Opens two panels:
- **VIEWER-BACKEND** — Python on port 8112
- **VIEWER-FRONTEND** — Vite on port 8113

### Option B: manual

```bash
# Terminal 1 — Backend
cd python-service
source .venv/bin/activate
uvicorn app.main_viewer:app --host 0.0.0.0 --port 8112

# Terminal 2 — Frontend
cd frontend
npm run dev:viewer
```

## 6. Open in browser

```
http://localhost:8113/viewer
```

## Ports

| Component | Port |
|-----------|------|
| Viewer backend | 8112 |
| Viewer frontend | 8113 |

These do NOT conflict with full Magic-Oak (8102/8103) — both can run simultaneously.

## Troubleshooting

- **Empty list**: check that `viewer_data/` has folders with `manifest.json`
- **Audio not playing**: verify `audio.ogg` exists and is not empty
- **No waveform**: verify `peaks.json` exists
- **Port conflict**: change ports in `vite.config.viewer.ts` and tmux script
