<!-- Synced with commit: 8723852 + uncommitted -->
# Installation

This project includes a Python Whisper service. Choose one of the two supported setups below:
- **Python venv (system Python)**
- **Conda / Miniforge**

Both paths target **Python 3.13.11**.

## Common prerequisites (macOS)
- Homebrew
- FFmpeg headers + pkg-config (needed for PyAV)

```bash
brew install pkg-config ffmpeg@6 portaudio
```

Note: `ffmpeg@6` is keg-only. We use its headers via env vars in the venv path below.

## Option A — Python venv (system Python)
Use this if you want the leanest setup and are OK managing system deps.

### 1) Install Python 3.13.11
```bash
brew install python@3.13
python3.13 --version
```

### 2) Create venv and install deps
```bash
cd /Users/mprinc/data/development/lab-zontik/ai-coding/magical-oak/python-service
python3.13 -m venv .venv-3.13.11
source .venv-3.13.11/bin/activate

PKG_CONFIG_PATH=/opt/homebrew/opt/ffmpeg@6/lib/pkgconfig \
LDFLAGS="-L/opt/homebrew/opt/ffmpeg@6/lib" \
CPPFLAGS="-I/opt/homebrew/opt/ffmpeg@6/include" \
pip install -r requirements.txt
```

### 3) Run
```bash
uvicorn app.main:app --host 0.0.0.0 --port 8102
```

### 4) Verify
```bash
curl http://localhost:8102/health
```

## Option B — Conda / Miniforge
Use this if you want the most reliable native-deps setup.

### 1) Create env
```bash
conda create -n magical-oak python=3.13.11 ffmpeg=6.* pkg-config portaudio -c conda-forge
conda activate magical-oak
```

### 2) Install deps
```bash
cd /Users/mprinc/data/development/lab-zontik/ai-coding/magical-oak/python-service
pip install -r requirements.txt
```

### 3) Run + verify
```bash
uvicorn app.main:app --host 0.0.0.0 --port 8102
curl http://localhost:8102/health
```

## Optional .env
```bash
cd /Users/mprinc/data/development/lab-zontik/ai-coding/magical-oak/python-service
cp .env.example .env
set -a; source .env; set +a
```
