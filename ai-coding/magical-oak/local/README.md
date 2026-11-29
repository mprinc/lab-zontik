# Local audio routing (macOS)

This folder documents how to set up local virtual audio devices on macOS so you can:
- split system audio and microphone,
- monitor what you send,
- inject audio into apps like Microsoft Teams or Zoom.

These steps are intended for local development/integration and do not modify the app codebase.

## Recommended options

1) **BlackHole (preferred, actively maintained)**
2) **Soundflower (legacy, use only if required)**

Commercial alternatives with nicer UIs (optional): Loopback, Audio Hijack.

## Install (generic)

### BlackHole

1) Download the installer from the official BlackHole site or install with Homebrew (if you already use it).
2) Run the installer `.pkg`.
3) If macOS blocks the extension, go to **System Settings → Privacy & Security** and allow it.
4) Restart if prompted.

https://existential.audio/blackhole/
https://existential.audio/blackhole/download/?code=2024582611

#### FAQ

Where is BlackHole located?
- BlackHole is an audio driver. You can find it in Audio MIDI Setup and within audio applications.

How can I listen to the audio and use BlackHole at the same time?
- Set up a Multi-Output Device.

### Soundflower (legacy)

1) Download the installer from the official Soundflower distribution or install with Homebrew (if available).
2) Run the installer `.pkg`.
3) Allow the system extension in **System Settings → Privacy & Security**.
4) Restart if prompted.

## Create routing devices (Audio MIDI Setup)

Open **Audio MIDI Setup** (Applications → Utilities).

### A) Multi‑Output Device (listen + send to a virtual device)
Use this to **hear system audio** while also routing it into Teams/Zoom.

1) Click **+ → Create Multi‑Output Device**.
2) Check your **physical speakers/headphones** and **BlackHole (or Soundflower)**.
3) Set **Master Device** to your physical speakers.
4) Enable **Drift Correction** for the virtual device.
5) Rename it to something clear, e.g. `MultiOut (Speakers + BH)`.

### B) Aggregate Device (combine mic + virtual source)
Use this to **mix your mic** with injected audio for a single app input.

1) Click **+ → Create Aggregate Device**.
2) Check your **microphone** and **BlackHole (or Soundflower)**.
3) Enable **Drift Correction** for the virtual device.
4) Rename it, e.g. `Agg (Mic + BH)`.

## Typical setups

### 1) Inject system audio into a meeting app (and still listen)
1) Set macOS **Output** to `MultiOut (Speakers + BH)`.
2) In Teams/Zoom, set **Microphone** to `BlackHole` *or* `Agg (Mic + BH)` if you also want your voice.

### 2) Inject audio from an app into a meeting app
1) In the source app, set **Output** to `BlackHole`.
2) In Teams/Zoom, set **Microphone** to `BlackHole` or `Agg (Mic + BH)`.
3) Monitor with `MultiOut (Speakers + BH)` if you need to hear it.

### 3) Use mic + injected audio together
1) Use the `Agg (Mic + BH)` device as the **Microphone** in Teams/Zoom.
2) Route injected audio into `BlackHole`.
3) Speak normally into your mic.

## Teams / Zoom settings

### Microsoft Teams
1) **Settings → Devices**
2) **Speaker**: your physical device (or `MultiOut (Speakers + BH)` if you want to hear everything).
3) **Microphone**: `BlackHole` or `Agg (Mic + BH)`.

### Zoom
1) **Settings → Audio**
2) **Speaker**: your physical device (or `MultiOut (Speakers + BH)`).
3) **Microphone**: `BlackHole` or `Agg (Mic + BH)`.

## Troubleshooting

- **No audio / permissions**: confirm the system extension is allowed in **Privacy & Security**.
- **Echo or feedback**: avoid routing the meeting app output back into the same input.
- **Latency**: prefer BlackHole 2ch and avoid unnecessary aggregates.
- **Device missing**: restart macOS and reopen Audio MIDI Setup.

## Notes

- If you only need a simple loopback, BlackHole 2ch is usually enough.
- Use Aggregate devices only when you need to merge mic + injected audio.
- Keep device names consistent so they are easy to select in meeting apps.
