import { useEffect, useState, useCallback } from "react";
import { useParams, Link } from "react-router-dom";
import { WaveformPlayer } from "./WaveformPlayer";
import { SegmentList } from "./SegmentList";

type Segment = {
  id: string;
  text: string;
  normalized_text?: string;
  annotated_text?: string;
  start: number;
  end: number;
};

type Manifest = {
  id: string;
  source: string;
  language: string;
  model: string;
  created_at: string;
  duration_sec: number;
  audio_url: string;
  peaks_url: string;
  segments: Segment[];
};

export function TranscriptionViewer() {
  const { id } = useParams<{ id: string }>();
  const [manifest, setManifest] = useState<Manifest | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [activeSegmentId, setActiveSegmentId] = useState<string | null>(null);
  const [autoFollow, setAutoFollow] = useState(false);

  useEffect(() => {
    if (!id) return;
    fetch(`/viewer/files/${id}/manifest.json`)
      .then((r) => {
        if (!r.ok) throw new Error("Not found");
        return r.json();
      })
      .then(setManifest)
      .catch((e) => setError(e.message));
  }, [id]);

  const handleTimeUpdate = useCallback(
    (time: number) => {
      if (!manifest) return;
      const seg = manifest.segments.find(
        (s) => time >= s.start && time < s.end
      );
      const newId = seg?.id ?? null;
      setActiveSegmentId((prev) => (prev === newId ? prev : newId));
    },
    [manifest]
  );

  const handleSegmentClick = useCallback((seg: Segment) => {
    setActiveSegmentId(seg.id);
    const seekTo = (window as any).__waveformSeekTo;
    if (seekTo) seekTo(seg.start);
  }, []);

  const handleSeek = useCallback(
    (time: number) => {
      handleTimeUpdate(time);
    },
    [handleTimeUpdate]
  );

  const [copyStatus, setCopyStatus] = useState("");

  const copyAllAsMarkdown = useCallback(() => {
    if (!manifest) return;
    const fmt = (sec: number) => {
      const h = Math.floor(sec / 3600);
      const m = Math.floor((sec % 3600) / 60);
      const s = Math.floor(sec % 60);
      if (h > 0) return `${h}:${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
      return `${m}:${s.toString().padStart(2, "0")}`;
    };
    const name = manifest.source.split("/").pop() ?? "Transcription";
    const lines = manifest.segments.map((seg) => {
      const time = `${fmt(seg.start)} - ${fmt(seg.end)}`;
      const text = seg.annotated_text || seg.normalized_text || seg.text;
      return `**${time}** ${text}`;
    });
    const md = `# ${name}\n\n${lines.join("\n\n")}`;
    navigator.clipboard.writeText(md).then(
      () => { setCopyStatus("Copied to Clipboard"); setTimeout(() => setCopyStatus(""), 2000); },
      () => { setCopyStatus("Failed copying to clipboard"); setTimeout(() => setCopyStatus(""), 3000); }
    );
  }, [manifest]);

  const exportAsMd = useCallback(() => {
    if (!manifest) return;
    const fmt = (sec: number) => {
      const h = Math.floor(sec / 3600);
      const m = Math.floor((sec % 3600) / 60);
      const s = Math.floor(sec % 60);
      if (h > 0) return `${h}:${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
      return `${m}:${s.toString().padStart(2, "0")}`;
    };
    const name = manifest.source.split("/").pop() ?? "Transcription";
    const lines = manifest.segments.map((seg) => {
      const time = `${fmt(seg.start)} - ${fmt(seg.end)}`;
      const text = seg.annotated_text || seg.normalized_text || seg.text;
      return `**${time}** ${text}`;
    });
    const md = `# ${name}\n\n${lines.join("\n\n")}`;
    const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = name.replace(/\.[^.]+$/, "") + ".md";
    a.click();
    URL.revokeObjectURL(url);
    setCopyStatus("MD exported");
    setTimeout(() => setCopyStatus(""), 2000);
  }, [manifest]);

  const exportAsHtml = useCallback(() => {
    if (!manifest) return;
    const fmt = (sec: number) => {
      const h = Math.floor(sec / 3600);
      const m = Math.floor((sec % 3600) / 60);
      const s = Math.floor(sec % 60);
      if (h > 0) return `${h}:${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
      return `${m}:${s.toString().padStart(2, "0")}`;
    };
    const renderHtml = (text: string) => text
      .replace(/\*\*(.+?)\*\*/g, '<strong style="color:#f97316;font-weight:700">$1</strong>')
      .replace(/\*(.+?)\*/g, '<em style="color:#94a3b8">$1</em>')
      .replace(/`(.+?)`/g, '<code style="background:rgba(249,115,22,0.15);color:#fbbf24;padding:1px 5px;border-radius:3px;font-size:13px">$1</code>')
      .replace(/<u>(.+?)<\/u>/g, '<u style="color:#4ade80;text-decoration-color:rgba(74,222,128,0.5)">$1</u>');

    const name = manifest.source.split("/").pop() ?? "Transcription";
    const plainText = (text: string) => text
      .replace(/\*\*(.+?)\*\*/g, "$1")
      .replace(/\*(.+?)\*/g, "$1")
      .replace(/`(.+?)`/g, "$1")
      .replace(/<u>(.+?)<\/u>/g, "$1");

    const rows = manifest.segments.map((seg) => {
      const time = `${fmt(seg.start)} - ${fmt(seg.end)}`;
      const display = seg.annotated_text || seg.normalized_text || seg.text;
      const plain = plainText(display);
      const hasNormalized = seg.normalized_text && seg.normalized_text !== seg.text;
      const originalRow = hasNormalized
        ? `<div class="original">${seg.text}</div>`
        : "";
      return `<tr>
        <td class="actions">
          <span class="btn" title="Copy time + text" onclick="navigator.clipboard.writeText('${time}  ${plain.replace(/'/g, "\\'")}')">📋</span>
          <span class="btn" title="Copy time" onclick="navigator.clipboard.writeText('${time}')">🕐</span>
        </td>
        <td class="time">${time}</td>
        <td class="text">${renderHtml(display)}${originalRow}</td>
      </tr>`;
    }).join("\n");

    const html = `<!DOCTYPE html>
<html lang="sr">
<head>
<meta charset="UTF-8">
<title>${name}</title>
<style>
  body { font-family: "Space Grotesk", "Segoe UI", sans-serif; background: #0f172a; color: #e2e8f0; margin: 0; padding: 24px 40px; }
  h1 { font-size: 24px; font-weight: 600; margin: 0 0 4px; }
  .meta { font-size: 13px; color: #94a3b8; margin-bottom: 20px; }
  table { border-collapse: collapse; width: 100%; }
  tr:hover { background: rgba(148,163,184,0.06); }
  .actions { opacity: 0; transition: opacity 0.15s; vertical-align: top; padding: 4px 4px 4px 0; white-space: nowrap; }
  tr:hover .actions { opacity: 1; }
  .btn { cursor: pointer; font-size: 11px; padding: 2px 4px; border-radius: 4px; }
  .btn:hover { background: rgba(148,163,184,0.15); }
  .time { color: #94a3b8; white-space: nowrap; vertical-align: top; padding: 4px 12px 4px 0; font-size: 13px; font-variant-numeric: tabular-nums; }
  .text { padding: 4px 0; font-size: 16px; line-height: 1.5; }
  .original { font-size: 11px; color: #64748b; opacity: 0.5; margin-top: 2px; }
  @media print { body { background: white; color: #1e293b; } tr:hover { background: none; } .actions { display: none; } td { color: #1e293b !important; } }
</style>
</head>
<body>
<h1>${name}</h1>
<div class="meta">${manifest.language.toUpperCase()} &middot; ${manifest.model} &middot; ${manifest.segments.length} segments &middot; ${fmt(manifest.duration_sec)}</div>
<table>${rows}</table>
</body>
</html>`;

    const blob = new Blob([html], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = name.replace(/\.[^.]+$/, "") + ".html";
    a.click();
    URL.revokeObjectURL(url);
    setCopyStatus("HTML exported");
    setTimeout(() => setCopyStatus(""), 2000);
  }, [manifest]);

  if (error) {
    return (
      <div className="viewer">
        <p className="viewer__error">Error: {error}</p>
        <Link to="/viewer">Back to list</Link>
      </div>
    );
  }

  if (!manifest) {
    return (
      <div className="viewer">
        <p className="viewer__loading">Loading transcription...</p>
      </div>
    );
  }

  const fileName = manifest.source.split("/").pop() ?? "Unknown";

  return (
    <div className="viewer">
      <header className="viewer__header">
        <div>
          <Link to="/viewer" className="viewer__back">Back</Link>
          <h2 className="viewer__title">
            {fileName}
            <button className="viewer__copy-all" onClick={copyAllAsMarkdown} title="Copy MD to clipboard">
              📋 MD
            </button>
            <button className="viewer__copy-all" onClick={exportAsMd} title="Download MD file">
              💾 MD
            </button>
            <button className="viewer__copy-all" onClick={exportAsHtml} title="Download HTML file">
              📄 HTML
            </button>
            {copyStatus && <span className="viewer__copy-status">{copyStatus}</span>}
          </h2>
          <div className="viewer__meta">
            <span>{manifest.language.toUpperCase()}</span>
            <span>{manifest.model}</span>
            <span>{manifest.segments.length} segments</span>
          </div>
        </div>
      </header>

      <WaveformPlayer
        audioUrl={manifest.audio_url}
        peaksUrl={manifest.peaks_url}
        duration={manifest.duration_sec}
        segments={manifest.segments}
        activeSegmentId={activeSegmentId}
        autoFollow={autoFollow}
        onAutoFollowChange={setAutoFollow}
        onTimeUpdate={handleTimeUpdate}
        onSeek={handleSeek}
      />

      <SegmentList
        segments={manifest.segments}
        activeSegmentId={activeSegmentId}
        autoFollow={autoFollow}
        onSegmentClick={handleSegmentClick}
      />
    </div>
  );
}
