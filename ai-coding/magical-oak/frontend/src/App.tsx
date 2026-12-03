import { useEffect, useMemo, useRef, useState } from "react";
import { Routes, Route, Link, useLocation } from "react-router-dom";
import { ViewerSelector } from "./ViewerSelector";
import { TranscriptionViewer } from "./TranscriptionViewer";

type StreamEvent = {
  type: "transcript";
  streamId: string;
  text: string;
  translation: string | null;
  speaker: string | null;
  isFinal: boolean;
  startMs: number | null;
  endMs: number | null;
  ts: number;
};

type StreamMessage = StreamEvent & { id: string };

type StreamConfig = {
  key: "remote" | "local";
  title: string;
  sourceLang: string;
  targetLang: string;
  accent: string;
};

const isEnglish = (lang: string) => lang.toLowerCase().startsWith("en");

const getEnglishUtterance = (stream: StreamConfig, msg: StreamEvent) => {
  if (isEnglish(stream.targetLang) && msg.translation) {
    return msg.translation;
  }
  if (isEnglish(stream.sourceLang)) {
    return msg.text;
  }
  return null;
};

const STREAMS: StreamConfig[] = [
  {
    key: "remote",
    title: "Remote audio (DE -> EN)",
    sourceLang: "de",
    targetLang: "en",
    accent: "#f97316",
  },
  {
    key: "local",
    title: "Local mic (EN -> DE)",
    sourceLang: "en",
    targetLang: "de",
    accent: "#0ea5e9",
  },
];

const API_BASE =
  import.meta.env.VITE_API_BASE_URL ?? "http://localhost:8101";
const WS_BASE =
  import.meta.env.VITE_API_WS_URL ?? "ws://localhost:8101";

const randomId = () => Math.random().toString(36).slice(2);

export default function App() {
  const location = useLocation();
  return (
    <div className="app">
      <nav className="app__nav">
        <Link to="/" className={`app__nav-link ${location.pathname === "/" ? "app__nav-link--active" : ""}`}>
          Live Streams
        </Link>
        <Link to="/viewer" className={`app__nav-link ${location.pathname.startsWith("/viewer") ? "app__nav-link--active" : ""}`}>
          Transcription Viewer
        </Link>
      </nav>
      <Routes>
        <Route path="/" element={<LiveView />} />
        <Route path="/viewer" element={<ViewerSelector />} />
        <Route path="/viewer/:id" element={<TranscriptionViewer />} />
      </Routes>
    </div>
  );
}

function LiveView() {
  const [messages, setMessages] = useState<Record<string, StreamMessage[]>>({
    remote: [],
    local: [],
  });
  const [status, setStatus] = useState("connecting");
  const [demo, setDemo] = useState(false);
  const [ttsEnabled, setTtsEnabled] = useState(false);
  const [ttsReady] = useState(() => {
    if (typeof window === "undefined") {
      return false;
    }
    return "speechSynthesis" in window && "SpeechSynthesisUtterance" in window;
  });
  const spokenIds = useRef<Set<string>>(new Set());
  const ttsStartTs = useRef<number | null>(null);

  useEffect(() => {
    let alive = true;
    const sockets: WebSocket[] = [];
    const demoTimers: number[] = [];

    async function init() {
      try {
        for (const stream of STREAMS) {
          const sessionId = await createSession(stream);
          if (!sessionId) {
            throw new Error("No session id");
          }
          const ws = new WebSocket(`${WS_BASE}/ws/sessions/${sessionId}`);
          sockets.push(ws);

          ws.onmessage = (event) => {
            const payload = JSON.parse(event.data) as StreamEvent;
            appendMessage(stream.key, payload);
          };

          ws.onopen = () => {
            if (alive) {
              setStatus("connected");
            }
          };

          ws.onerror = () => {
            if (alive) {
              setStatus("error");
            }
          };
        }
      } catch (_err) {
        if (!alive) {
          return;
        }
        setStatus("demo");
        setDemo(true);
        for (const stream of STREAMS) {
          const timer = window.setInterval(() => {
            appendMessage(stream.key, {
              type: "transcript",
              streamId: stream.key,
              text: `Demo message from ${stream.sourceLang.toUpperCase()}`,
              translation: `Translated to ${stream.targetLang.toUpperCase()}`,
              speaker: stream.key === "remote" ? "speaker_1" : "speaker_2",
              isFinal: true,
              startMs: null,
              endMs: null,
              ts: Date.now(),
            });
          }, stream.key === "remote" ? 4200 : 5100);
          demoTimers.push(timer);
        }
      }
    }

    function appendMessage(streamKey: string, payload: StreamEvent) {
      setMessages((prev) => {
        const next = { ...prev };
        const entry: StreamMessage = { ...payload, id: randomId() };
        next[streamKey] = [...(prev[streamKey] ?? []), entry];
        return next;
      });
    }

    init();

    return () => {
      alive = false;
      sockets.forEach((ws) => ws.close());
      demoTimers.forEach((timer) => window.clearInterval(timer));
    };
  }, []);

  useEffect(() => {
    if (!ttsEnabled) {
      ttsStartTs.current = null;
      return;
    }
    spokenIds.current.clear();
    ttsStartTs.current = Date.now();
  }, [ttsEnabled]);

  useEffect(() => {
    if (!ttsReady) {
      return;
    }
    const synth = window.speechSynthesis;
    if (!ttsEnabled) {
      synth.cancel();
      return;
    }

    const queue: Array<{ text: string; ts: number }> = [];
    const gateTs = ttsStartTs.current;

    STREAMS.forEach((stream) => {
      const streamMessages = messages[stream.key] ?? [];
      streamMessages.forEach((msg) => {
        if (spokenIds.current.has(msg.id)) {
          return;
        }
        if (!msg.isFinal) {
          return;
        }
        if (gateTs && msg.ts < gateTs) {
          spokenIds.current.add(msg.id);
          return;
        }
        const english = getEnglishUtterance(stream, msg)?.trim();
        if (!english) {
          return;
        }
        spokenIds.current.add(msg.id);
        queue.push({ text: english, ts: msg.ts });
      });
    });

    if (!queue.length) {
      return;
    }

    queue.sort((a, b) => a.ts - b.ts);
    queue.forEach((item) => {
      const utterance = new SpeechSynthesisUtterance(item.text);
      utterance.lang = "en-US";
      synth.speak(utterance);
    });
  }, [messages, ttsEnabled, ttsReady]);

  const statusLabel = useMemo(() => {
    if (demo) return "demo mode";
    return status;
  }, [demo, status]);

  return (
    <>
      <header className="app__header">
        <div>
          <p className="app__eyebrow">Magical Oak</p>
          <h1>Live bilingual streams</h1>
        </div>
        <div className="app__controls">
          <div className={`status status--${status}`}>{statusLabel}</div>
          <label
            className={`tts-toggle ${ttsReady ? "" : "tts-toggle--disabled"}`}
            title={
              ttsReady
                ? "Speak English messages aloud"
                : "TTS not supported in this browser"
            }
          >
            <input
              type="checkbox"
              checked={ttsEnabled}
              onChange={(event) => setTtsEnabled(event.target.checked)}
              disabled={!ttsReady}
              aria-label="Toggle English text to speech"
            />
            <span>{ttsReady ? "English TTS" : "TTS unavailable"}</span>
          </label>
        </div>
      </header>

      <main className="columns">
        {STREAMS.map((stream) => (
          <StreamPanel
            key={stream.key}
            title={stream.title}
            accent={stream.accent}
            messages={messages[stream.key] ?? []}
          />
        ))}
      </main>
    </>
  );
}

async function createSession(stream: StreamConfig) {
  const response = await fetch(`${API_BASE}/sessions`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      streamId: stream.key,
      sourceLang: stream.sourceLang,
      targetLang: stream.targetLang,
      diarization: true,
      autoTranslate: true,
      sampleRate: 16000,
    }),
  });
  if (!response.ok) {
    return null;
  }
  const data = (await response.json()) as { id: string };
  return data.id;
}

function StreamPanel({
  title,
  accent,
  messages,
}: {
  title: string;
  accent: string;
  messages: StreamMessage[];
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) {
      return;
    }
    container.scrollTop = container.scrollHeight;
  }, [messages.length]);

  return (
    <section className="panel" style={{ borderColor: accent }}>
      <div className="panel__header" style={{ color: accent }}>
        <h2>{title}</h2>
      </div>
      <div className="panel__body" ref={containerRef}>
        {messages.map((msg) => (
          <article key={msg.id} className="message">
            <div className="message__meta">
              <span className="message__speaker">
                {msg.speaker ?? "speaker"}
              </span>
              <span className="message__time">
                {new Date(msg.ts).toLocaleTimeString()}
              </span>
            </div>
            <p className="message__text">{msg.text}</p>
            {msg.translation && (
              <p className="message__translation">{msg.translation}</p>
            )}
          </article>
        ))}
      </div>
    </section>
  );
}
