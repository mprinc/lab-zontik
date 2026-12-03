import { useEffect, useRef } from "react";

type Segment = {
  id: string;
  text: string;
  normalized_text?: string;
  annotated_text?: string;
  start: number;
  end: number;
};

type Props = {
  segments: Segment[];
  activeSegmentId: string | null;
  autoFollow: boolean;
  onSegmentClick: (segment: Segment) => void;
};

function formatTime(sec: number): string {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = Math.floor(sec % 60);
  if (h > 0) return `${h}:${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

function renderAnnotated(text: string) {
  let html = text
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/\*(.+?)\*/g, "<em>$1</em>")
    .replace(/`(.+?)`/g, '<code>$1</code>')
    .replace(/<u>(.+?)<\/u>/g, "<u>$1</u>");
  return <span dangerouslySetInnerHTML={{ __html: html }} />;
}

function renderDiff(original: string, normalized: string) {
  const normSet = new Set(normalized.toLowerCase().split(/\s+/).filter(Boolean));
  const words = original.split(/(\s+)/);
  return (
    <>
      {words.map((word, i) => {
        if (!word.trim()) return <span key={i}>{word}</span>;
        const differs = !normSet.has(word.toLowerCase());
        return differs
          ? <span key={i} className="segment-list__diff-word">{word}</span>
          : <span key={i}>{word}</span>;
      })}
    </>
  );
}

export function SegmentList({ segments, activeSegmentId, autoFollow, onSegmentClick }: Props) {
  const activeRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (autoFollow && activeRef.current && containerRef.current) {
      activeRef.current.scrollIntoView({
        behavior: "smooth",
        block: "nearest",
      });
    }
  }, [activeSegmentId, autoFollow]);

  return (
    <div className="segment-list" ref={containerRef}>
      {segments.map((seg) => {
        const isActive = seg.id === activeSegmentId;
        return (
          <div
            key={seg.id}
            ref={isActive ? activeRef : undefined}
            className={`segment-list__item ${isActive ? "segment-list__item--active" : ""}`}
            onClick={() => onSegmentClick(seg)}
          >
            <div className="segment-list__actions">
              <button
                className="segment-list__action"
                title="Copy time + text"
                onClick={(e) => {
                  e.stopPropagation();
                  navigator.clipboard.writeText(`${formatTime(seg.start)} - ${formatTime(seg.end)}  ${seg.text}`);
                }}
              >
                📋
              </button>
              <button
                className="segment-list__action"
                title="Copy time"
                onClick={(e) => {
                  e.stopPropagation();
                  navigator.clipboard.writeText(`${formatTime(seg.start)} - ${formatTime(seg.end)}`);
                }}
              >
                🕐
              </button>
            </div>
            <div className="segment-list__time">
              {formatTime(seg.start)} - {formatTime(seg.end)}
            </div>
            <div className="segment-list__text">
              {seg.annotated_text
                ? renderAnnotated(seg.annotated_text)
                : (seg.normalized_text || seg.text)}
              {seg.normalized_text && seg.normalized_text !== seg.text && (
                <div className="segment-list__original">
                  {renderDiff(seg.text, seg.normalized_text)}
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
