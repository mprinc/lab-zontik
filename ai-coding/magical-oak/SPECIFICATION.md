<!-- Synced with commit: 8723852 + uncommitted -->
# Magical Oak - Specification

## Overview
Magical Oak is a macOS-focused application for real-time, bidirectional speech translation and offline transcription review. It listens to two simultaneous audio sources (remote audio from an app like Zoom and the local microphone), transcribes each stream with Whisper, translates in both directions (DE->EN and EN->DE), and renders two live, scrollable text streams on screen. The goal is to enable natural live conversations with minimal delay, while keeping the UI simple and always up to date.

## Goals
- Capture two concurrent audio streams and process them in parallel.
- Transcribe speech in near real time and emit partial + final segments.
- Translate each stream into the opposite language with configurable strategy.
- Display both streams as two independent, continuous chat timelines.
- Support optional speaker diarization labels on transcripts.

## Primary Use Cases

### Live Translation
- Listen to a German speaker while seeing live English translation.
- Speak English while seeing a live German translation of your speech.
- Use a virtual audio device (Soundflower/BlackHole) to capture app audio.

### Offline Transcription Viewer
- Transcribe a recorded meeting (MP3/WAV/etc.) with Whisper (large-v3 for Serbian).
- Review transcription with waveform player — click segments to seek, auto-follow playback.
- Normalize ASR errors using local LLMs (fix misheard words, grammar).
- Annotate key topics, decisions, and action items using LLM-based Markdown highlighting.
- Export annotated transcript as Markdown.

## Functional Requirements
### Audio Input
- Support two parallel input channels:
  - Remote/app audio (via virtual device routing).
  - Local microphone audio.
- Accept PCM audio chunks in real time.
- Allow per-stream configuration (sample rate, language, diarization on/off).

### Transcription
- Use Whisper for streaming transcription.
- Emit partial segments as they arrive.
- Emit final segments when sentence boundary is detected (Whisper punctuation or end-of-utterance heuristic).

### Translation
- Translate each transcript to the opposite language.
- Default to OpenAI API for translation quality.
- Allow translation strategy per stream:
  - sentence (wait for punctuation)
  - incremental (partial updates)
  - summarize/simplify (optional)

### UI/UX
- Render two scrollable text timelines side by side.
- Each message shows:
  - timestamp
  - speaker label (if diarization enabled)
  - original transcript + translation
- Live updates without page refresh.

### Configuration
- Language direction per stream (DE->EN, EN->DE).
- Model size for Whisper (tiny/small/medium/large).
- Translation engine selection (OpenAI or offline, optional).
- Latency vs quality preference (chunk size, sentence detection).

## Non-Functional Requirements
- Target platform: macOS (M1/M2 recommended).
- Latency: partial text within ~1-2 seconds, final within ~3-5 seconds (hardware dependent).
- Reliability: continue streaming under network drops with reconnect.
- Privacy: local transcription; translation may be remote depending on engine.

## Constraints and Assumptions
- Audio routing is handled by external tools (Soundflower/BlackHole).
- OpenAI API usage requires network access and paid tokens.
- Diarization is optional and may increase latency.

## Out of Scope (Initial Version)
- Native desktop UI (Electron/Swift).
- Automatic device discovery and OS-level audio routing.
- In-browser text editing of transcription segments (planned).

## Acceptance Criteria
- Two audio streams are processed concurrently.
- Transcripts and translations update in real time in two panels.
- API docs (OpenAPI) are available for REST endpoints.
- Dockerized services run independently and are documented.
