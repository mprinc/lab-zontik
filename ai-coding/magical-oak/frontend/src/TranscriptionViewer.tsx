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
      const text = seg.annotated_text || seg.text;
      return `**${time}** ${text}`;
    });
    const md = `# ${name}\n\n${lines.join("\n\n")}`;
    navigator.clipboard.writeText(md);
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
            <button className="viewer__copy-all" onClick={copyAllAsMarkdown} title="Copy all as Markdown">
              📋 MD
            </button>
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
