import { useRef, useEffect, useCallback, useState } from "react";
import WaveSurfer from "wavesurfer.js";
import RegionsPlugin from "wavesurfer.js/dist/plugins/regions.js";
import TimelinePlugin from "wavesurfer.js/dist/plugins/timeline.js";

type Segment = {
  id: string;
  text: string;
  start: number;
  end: number;
};

type Props = {
  audioUrl: string;
  peaksUrl: string;
  duration: number;
  segments: Segment[];
  activeSegmentId: string | null;
  autoFollow: boolean;
  onAutoFollowChange: (v: boolean) => void;
  onTimeUpdate: (time: number) => void;
  onSeek: (time: number) => void;
};

export function WaveformPlayer({
  audioUrl,
  peaksUrl,
  duration,
  segments,
  activeSegmentId,
  autoFollow,
  onAutoFollowChange,
  onTimeUpdate,
  onSeek,
}: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const wsRef = useRef<WaveSurfer | null>(null);
  const regionsRef = useRef<ReturnType<typeof RegionsPlugin.create> | null>(null);
  const activeRegionRef = useRef<any>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [zoom, setZoom] = useState(0);
  const [compact, setCompact] = useState(false);

  useEffect(() => {
    if (!containerRef.current) return;

    const regions = RegionsPlugin.create();
    regionsRef.current = regions;

    fetch(peaksUrl)
      .then((r) => r.json())
      .then((peaks: number[]) => {
        if (!containerRef.current) return;

        const ws = WaveSurfer.create({
          container: containerRef.current,
          waveColor: "#475569",
          progressColor: "#f97316",
          cursorColor: "#f97316",
          cursorWidth: 2,
          height: 40,
          barWidth: 2,
          barGap: 1,
          barRadius: 2,
          normalize: true,
          peaks: [peaks],
          duration,
          url: audioUrl,
          backend: "MediaElement" as const,
          mediaControls: false,
          plugins: [
            regions,
            TimelinePlugin.create({
              height: 16,
              secondaryLabelOpacity: 0,
              style: { fontSize: "10px", color: "#94a3b8" },
              formatTimeCallback: (sec: number) => {
                const h = Math.floor(sec / 3600);
                const m = Math.floor((sec % 3600) / 60);
                const s = Math.floor(sec % 60);
                if (h > 0) return `${h}:${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
                return `${m}:${s.toString().padStart(2, "0")}`;
              },
            }),
          ],
        });

        ws.on("play", () => setIsPlaying(true));
        ws.on("pause", () => setIsPlaying(false));
        ws.on("audioprocess", (time: number) => {
          setCurrentTime(time);
          onTimeUpdate(time);
        });
        ws.on("seeking", (time: number) => {
          setCurrentTime(time);
          onTimeUpdate(time);
        });
        ws.on("click", () => {
          onSeek(ws.getCurrentTime());
        });

        wsRef.current = ws;
      });

    return () => {
      wsRef.current?.destroy();
      wsRef.current = null;
    };
  }, [audioUrl, peaksUrl, duration]);

  // Highlight active segment region
  useEffect(() => {
    const regions = regionsRef.current;
    if (!regions) return;

    // Remove previous region
    if (activeRegionRef.current) {
      activeRegionRef.current.remove();
      activeRegionRef.current = null;
    }

    if (!activeSegmentId) return;

    const seg = segments.find((s) => s.id === activeSegmentId);
    if (!seg) return;

    activeRegionRef.current = regions.addRegion({
      start: seg.start,
      end: seg.end,
      color: "rgba(249, 115, 22, 0.15)",
      drag: false,
      resize: false,
    });
  }, [activeSegmentId, segments]);

  // Zoom
  useEffect(() => {
    wsRef.current?.zoom(zoom);
  }, [zoom]);

  // Detect sticky (scrolled past header)
  useEffect(() => {
    const el = wrapperRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => setCompact(!entry.isIntersecting),
      { threshold: 0, rootMargin: "-1px 0px 0px 0px" }
    );
    // Observe a sentinel: the parent's previous sibling (header)
    const header = el.previousElementSibling;
    if (header) observer.observe(header);
    return () => observer.disconnect();
  }, []);

  // Resize waveform when compact changes
  useEffect(() => {
    if (wsRef.current) {
      wsRef.current.setOptions({ height: compact ? 14 : 40 });
    }
  }, [compact]);

  // Spacebar play/pause
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.code === "Space" && !["INPUT", "TEXTAREA", "BUTTON"].includes((e.target as HTMLElement).tagName)) {
        e.preventDefault();
        wsRef.current?.playPause();
      }
    };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, []);

  const togglePlay = useCallback(() => {
    wsRef.current?.playPause();
  }, []);

  const seekTo = useCallback((time: number) => {
    const ws = wsRef.current;
    if (!ws) return;
    ws.setTime(time);
    if (!isPlaying) ws.play();
  }, [isPlaying]);

  // Expose seekTo via ref-like pattern
  useEffect(() => {
    (window as any).__waveformSeekTo = seekTo;
    return () => { delete (window as any).__waveformSeekTo; };
  }, [seekTo]);

  const formatTime = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${m}:${s.toString().padStart(2, "0")}`;
  };

  return (
    <div className={`waveform-player ${compact ? "waveform-player--compact" : ""}`} ref={wrapperRef}>
      {!compact && (
        <div className="waveform-player__controls">
          <button className="waveform-player__play" onClick={togglePlay}>
            {isPlaying ? "Pause" : "Play"}
          </button>
          <span className="waveform-player__time">
            {formatTime(currentTime)} / {formatTime(duration)}
          </span>
          <div className="waveform-player__zoom">
            <label>Zoom:</label>
            <input
              type="range"
              min={0}
              max={500}
              value={zoom}
              onChange={(e) => setZoom(Number(e.target.value))}
            />
          </div>
          <label className="waveform-player__follow-toggle">
            <input
              type="checkbox"
              checked={autoFollow}
              onChange={(e) => onAutoFollowChange(e.target.checked)}
            />
            <span>Follow</span>
          </label>
        </div>
      )}
      <div className="waveform-player__wave" ref={containerRef} />
    </div>
  );
}
