# Viewer — Standalone Deployment (view-only, no transcription)

## Циљ

Омогућити преглед већ процесираних транскрипција **без** покретања Whisper сервиса, LLM Proxy-ја, или било чега везаног за транскрипцију/нормализацију/анотацију.

## Шта је потребно

### 1. Компоненте апликације

| Компонента | Потребна | Улога |
|-----------|----------|-------|
| `frontend/` | ✅ Да | Viewer UI (waveform, сегменти, анотације) |
| `python-service/app/viewer.py` | ✅ Дјелимично | Само `GET /viewer/files/{id}/{file}` и `GET /viewer/list` (сервирање фајлова) |
| `python-service/app/main.py` | ❌ Не | Whisper, транскрипција |
| `api-service/` | ❌ Не | Live streams |
| LLM Proxy | ❌ Не | Нормализација/анотација |
| Ollama / MLX | ❌ Не | LLM inference |

Алтернатива за Python сервис: **nginx** или било који статички HTTP сервер са Range request подршком.

### 2. Подаци (на фајл систему, нема базе)

```
python-service/viewer_data/<id>/
├── manifest.json    # метаподаци + сегменти + annotated_text + normalized_text
├── audio.ogg        # аудио (OGG Opus 48kbps mono)
└── peaks.json       # waveform peaks за wavesurfer
```

### 3. Гдје се налази сваки тип податка

| Податак | Локација | Формат |
|---------|----------|--------|
| Аудио | `viewer_data/<id>/audio.ogg` | OGG Opus 48kbps mono |
| Текст (оригинал ASR) | `manifest.json` → `segments[].text` | String |
| Нормализован текст | `manifest.json` → `segments[].normalized_text` | String |
| Анотације (MD формат) | `manifest.json` → `segments[].annotated_text` | Markdown string (`**bold**`, `*italic*`, `` `code` ``, `<u>underline</u>`) |
| Времена сегмената | `manifest.json` → `segments[].start`, `.end` | Float (секунде) |
| Waveform peaks | `viewer_data/<id>/peaks.json` | Float array (max amplitude per chunk) |
| Метаподаци | `manifest.json` → `id`, `name`, `language`, `model`, `status`, `duration_sec` | JSON |

### 4. Минимални deployment

```
# Опција А: Python (тренутни сервис, само viewer руте)
uvicorn app.main:app --port 8102   # покреће и viewer и whisper, али whisper не смета
cd ../frontend && npm run dev

# Опција Б: nginx (без Python-а уопште)
# nginx сервира viewer_data/ као статичке фајлове + frontend build
```

## Стратегија рефакторисања

### Принцип

Два омотача (full + viewer-only) који дијеле исте модуларне компоненте. **Нула дуплираног кода** — разлика је само у томе шта сваки омотач увози.

### Циљна структура фолдера

```
python-service/
├── app/
│   ├── core/                    # Дијељене компоненте (обе верзије)
│   │   ├── viewer_routes.py     # GET /viewer/list, GET /viewer/files (read-only)
│   │   ├── models.py            # Pydantic модели, типови
│   │   ├── peaks.py             # Генерисање peaks-а
│   │   ├── audio.py             # OGG конверзија, ffmpeg helpers
│   │   ├── cyrillic.py          # Латиница → ћирилица транслитерација
│   │   └── config.py            # Конфигурација, путање, ENV
│   │
│   ├── full/                    # САМО за пуну верзију
│   │   ├── whisper_engine.py    # WhisperEngine класа, модели
│   │   ├── transcribe.py        # POST /transcribe endpoint
│   │   ├── prepare.py           # POST /viewer/prepare (транскрипција)
│   │   ├── normalize.py         # POST /viewer/normalize (LLM)
│   │   ├── annotate.py          # POST /viewer/annotate (LLM)
│   │   ├── llm_client.py        # httpx позиви ка LLM Proxy
│   │   ├── listen.py            # ListenManager, sounddevice
│   │   └── diarizer.py          # Diarizer класа
│   │
│   ├── main_full.py             # Омотач: ПУНА верзија (увози core + full)
│   └── main_viewer.py           # Омотач: VIEWER-ONLY (увози само core)
│
├── viewer_data/                 # Процесирани подаци (дијељено)
├── requirements.txt             # Пуне зависности (whisper, numpy, httpx, ...)
└── requirements-viewer.txt      # Минималне зависности (fastapi, uvicorn)

frontend/
├── src/
│   ├── components/              # Дијељене компоненте
│   │   ├── WaveformPlayer.tsx
│   │   ├── SegmentList.tsx
│   │   ├── TranscriptionViewer.tsx
│   │   └── ViewerSelector.tsx
│   │
│   ├── live/                    # САМО за пуну верзију
│   │   └── LiveView.tsx         # Live streams (извучен из App.tsx)
│   │
│   ├── App.tsx                  # Full: routing (/ + /viewer)
│   ├── AppViewer.tsx            # Viewer-only: routing (само /viewer)
│   ├── main.tsx                 # Full entrypoint
│   └── main_viewer.tsx          # Viewer-only entrypoint
```

### Покретање

```bash
# ПУНА верзија (транскрипција + viewer + live streams)
uvicorn app.main_full:app --port 8102
cd frontend && npm run dev            # или: vite --mode full

# VIEWER-ONLY (само прегледач)
uvicorn app.main_viewer:app --port 8102
cd frontend && npm run dev:viewer     # или: vite --mode viewer
```

### Кораци имплементације

**Фаза 0: Тестови (ПРИЈЕ рефакторисања)**
- [ ] Написати тестове за постојећу функционалност (viewer routes, prepare, normalize, annotate)
- [ ] Тестови покривају: API ендпоинте, manifest читање/писање, resume логику
- [ ] Тестови служе као safety net — ако рефакторисање нешто сломи, тест ће пасти

**Фаза 1: Backend модуларизација**
- [ ] Извући дијељене компоненте у `app/core/`
- [ ] Извући пуне компоненте у `app/full/`
- [ ] Креирати `main_full.py` (увози core + full)
- [ ] Креирати `main_viewer.py` (увози само core)
- [ ] `requirements-viewer.txt` само fastapi + uvicorn
- [ ] Провјерити: `main_viewer.py` ради БЕЗ whisper, numpy, httpx

**Фаза 2: Frontend модуларизација**
- [ ] Извући LiveView из App.tsx у `live/LiveView.tsx`
- [ ] Извући viewer компоненте у `components/`
- [ ] Креирати `AppViewer.tsx` (само viewer руте)
- [ ] Додати `main_viewer.tsx` entrypoint
- [ ] Vite конфигурација за два мода (full / viewer)

**Фаза 3: Docker + deployment**
- [ ] Dockerfile.full (пуна верзија)
- [ ] Dockerfile.viewer (минимална — мали image, без whisper/numpy)
- [ ] docker-compose.yml за обе варијанте

### Кључни принципи

1. **Нема дуплираног кода** — `core/` се увози из оба омотача
2. **Viewer-only нема тешке зависности** — без whisper, numpy, httpx, sounddevice
3. **Исти `viewer_data/` фолдер** — пуна верзија генерише, viewer-only чита
4. **Исти фронтенд компоненти** — разлика је само у routing-у и entrypoint-у
5. **Тестови прво** — рефакторисање без тестова = ризик

---

## Анализа утицаја (Refactor Prepare)

### Тренутно стање

- **Нема постојећих тестова** — ни backend ни frontend
- `viewer.py` = 563 линија, монолитан (read-only + processing у истом фајлу)
- `main.py` = 641 линија, монолитан (Whisper + WS + models + health у истом)

### Категоризација кода: viewer.py

**Core (обе верзије):**

| Функција | Локација | Опис |
|----------|----------|------|
| `_lat_to_cyr()` | `viewer.py:36` | Латиница → ћирилица |
| `_make_id()` | `viewer.py:56` | SHA256 hash за ID |
| `OUTPUT_DIR` | `viewer.py:53` | Путања до viewer_data |
| `PrepareRequest`, `PrepareResponse` | `viewer.py:61-76` | Pydantic модели |
| `serve_file()` GET | `viewer.py:286` | Сервирање OGG/peaks/manifest |
| `list_prepared()` GET | `viewer.py:543` | Листа транскрипција |

**Full (само пуна верзија):**

| Функција | Локација | Опис | Зависности |
|----------|----------|------|------------|
| `_convert_to_ogg()` | `viewer.py:79` | ffmpeg конверзија | subprocess |
| `_generate_peaks()` | `viewer.py:91` | Waveform peaks | numpy, subprocess |
| `_get_duration()` | `viewer.py:119` | ffprobe трајање | subprocess |
| `_write_manifest()` | `viewer.py:128` | Упис manifest | json, Path |
| `prepare()` POST | `viewer.py:149` | Транскрипција pipeline | WhisperEngine, ffmpeg, numpy |
| `_llm_batch()` | `viewer.py:359` | LLM позив | httpx |
| `_llm_stream()` | `viewer.py:419` | Streaming LLM обрада | httpx, manifest I/O |
| `annotate()` POST | `viewer.py:513` | LLM анотирање | _llm_stream |
| `normalize()` POST | `viewer.py:519` | LLM нормализација | _llm_stream |
| `regenerate_peaks()` POST | `viewer.py:525` | Регенерисање peaks | _generate_peaks |
| `LLMBatchRequest` | `viewer.py:359` | Pydantic модел | - |

### Категоризација кода: main.py

**Full (све у main.py иде у full):**

| Компонента | Локација | Опис |
|-----------|----------|------|
| `WhisperEngine` | `main.py:55` | Lazy-load Whisper модели |
| `Diarizer` | `main.py:95` | Speaker diarization (stub) |
| `ListenManager` | `main.py:121` | Realtime audio capture |
| `POST /transcribe` | `main.py:329` | File transcription |
| `GET /models`, `POST /models/load` | `main.py:412-445` | Model management |
| `POST /listen/*` | `main.py:495-517` | Listen control |
| `WS /ws/transcribe`, `/ws/listen` | `main.py:529-641` | WebSocket endpoints |
| `GET /health`, `/devices` | `main.py:448-492` | Status endpoints |

### Frontend категоризација

| Фајл | Категорија | Промјена |
|------|-----------|----------|
| `App.tsx` | Shared → раздвојити | Извући LiveView; App остаје full router |
| `ViewerSelector.tsx` | Viewer-only | → `components/` |
| `TranscriptionViewer.tsx` | Viewer-only | → `components/` |
| `WaveformPlayer.tsx` | Viewer | → `components/` |
| `SegmentList.tsx` | Viewer | → `components/` |
| `main.tsx` | Full entrypoint | Остаје |

### Потребни тестови (пре рефакторисања)

| Тест | Тип | Локација | Шта покрива |
|------|-----|----------|------------|
| `test_lat_to_cyr` | Unit | `app/__tests__/test_viewer_utils.py` | Транслитерација |
| `test_make_id` | Unit | `app/__tests__/test_viewer_utils.py` | ID генерисање |
| `test_serve_file` | Unit | `app/__tests__/test_viewer_routes.py` | GET фајл сервирање |
| `test_list_prepared` | Unit | `app/__tests__/test_viewer_routes.py` | GET листа |
| `test_prepare_manifest` | Integration | `app/__tests__/test_viewer_prepare.py` | Manifest write/resume |
| `test_llm_batch` | Unit (mock) | `app/__tests__/test_viewer_llm.py` | LLM batch позив |
| `test_resume_logic` | Unit | `app/__tests__/test_viewer_llm.py` | Resume прескакање |

### Написани тестови (Фаза 0 — ✅ завршена)

**32 тестова, сви пролазе.** Покретање: `PYTHONPATH=. .venv-3.13.11/bin/pytest app/__tests__/ -v`

| Тест фајл | Тестова | Покрива |
|-----------|---------|---------|
| `app/__tests__/test_viewer_utils.py` | 17 | `_lat_to_cyr()`, `_make_id()` — све ивичне случајеве |
| `app/__tests__/test_viewer_routes.py` | 8 | `GET /viewer/list`, `GET /viewer/files` — празна листа, итеми, непостојећи фајлови |
| `app/__tests__/test_viewer_llm.py` | 7 | Resume логика, force, checkpoint, annotate/normalize routing, not found |

### Спремност за рефакторисање

- ✅ Анализа утицаја завршена
- ✅ Тестови написани и пролазе (32/32)
- ✅ `/refactor-go` — модуларизација извршена

### Имплементирано (refactor-go)

| Корак | Комит | Шта |
|-------|-------|-----|
| 1 | `extract cyrillic, config, models into core/` | `core/cyrillic.py`, `core/config.py`, `core/models.py` |
| 2 | `extract read-only viewer routes into core/` | `core/viewer_routes.py` (GET /list, GET /files) |
| 3 | `add viewer-only entrypoint` | `main_viewer.py` — само core руте |
| 4 | `add requirements-viewer.txt` | Минималне зависности (fastapi + uvicorn) |
| 5 | `modularize frontend` | `live/LiveView.tsx`, `components/`, `AppViewer.tsx` |

### Текуће стање структуре

```
python-service/app/
├── core/
│   ├── cyrillic.py          ✅ Extracted
│   ├── config.py            ✅ Extracted (OUTPUT_DIR, make_id, LLM config)
│   ├── models.py            ✅ Extracted (PrepareRequest, LLMBatchRequest)
│   └── viewer_routes.py     ✅ Extracted (GET /list, GET /files)
├── full/
│   ├── audio.py             ✅ Extracted (convert_to_ogg, generate_peaks, get_duration)
│   ├── llm_client.py        ✅ Extracted (llm_batch, llm_stream, prompts)
│   └── whisper_engine.py    ✅ Extracted (WhisperEngine, WHISPER_MODELS)
├── __tests__/
│   ├── test_viewer_utils.py     17 tests
│   ├── test_viewer_routes.py     8 tests
│   ├── test_viewer_llm.py        7 tests
│   ├── test_audio.py             9 tests
│   └── test_whisper_engine.py   12 tests  (УКУПНО: 52 тестова)
├── main.py                  Full entrypoint (Diarizer, ListenManager, transcribe, WS)
├── main_viewer.py           ✅ Viewer-only entrypoint (само core руте)
├── viewer.py                Processing routes (prepare, annotate, normalize, regenerate-peaks)
├── requirements.txt         Пуне зависности
└── requirements-viewer.txt  ✅ Минималне (fastapi + uvicorn)

frontend/src/
├── components/
│   ├── WaveformPlayer.tsx   ✅ Moved
│   ├── SegmentList.tsx      ✅ Moved
│   ├── TranscriptionViewer.tsx ✅ Moved
│   └── ViewerSelector.tsx   ✅ Moved
├── live/
│   └── LiveView.tsx         ✅ Extracted from App.tsx
├── App.tsx                  Full router (/ + /viewer)
├── AppViewer.tsx            ✅ Viewer-only router
├── main.tsx                 Full entrypoint
├── main_viewer.tsx          ✅ Viewer-only entrypoint
├── vite.config.ts           Full Vite config
├── vite.config.viewer.ts    ✅ Viewer-only Vite config
└── index-viewer.html        ✅ Viewer-only HTML
```

### Покретање

```bash
# ПУНА верзија
uvicorn app.main:app --port 8102
cd frontend && npm run dev

# VIEWER-ONLY
uvicorn app.main_viewer:app --port 8102
cd frontend && npm run dev:viewer
```

### Следећи кораци (будуће итерације)

- [ ] Извући Diarizer и ListenManager из `main.py` у `full/`
- [ ] Dockerfile.full и Dockerfile.viewer
- [ ] docker-compose за обе варијанте
- [ ] Frontend тестови (Vitest)
