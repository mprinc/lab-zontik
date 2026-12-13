import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

type ViewerItem = {
  id: string;
  name: string | null;
  source: string;
  language: string;
  model: string;
  duration_sec: number;
  created_at: string;
  manifest_url: string;
};

function formatDuration(sec: number): string {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = Math.floor(sec % 60);
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m ${s}s`;
}

export function ViewerSelector() {
  const [items, setItems] = useState<ViewerItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/viewer/list")
      .then((r) => r.json())
      .then((data) => {
        setItems(data.items ?? []);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  return (
    <div className="viewer-selector">
      <header className="app__header">
        <div>
          <p className="app__eyebrow">Magical Oak</p>
          <h1>Transcription Viewer</h1>
        </div>
      </header>

      <div className="viewer-selector__content">
        {loading && <p className="viewer-selector__status">Loading...</p>}
        {!loading && items.length === 0 && (
          <p className="viewer-selector__status">
            No transcriptions prepared yet. Use <code>POST /viewer/prepare</code> to create one.
          </p>
        )}
        {items.length > 0 && (
          <div className="viewer-selector__list">
            {items.map((item) => (
              <Link
                key={item.id}
                to={`/viewer/${item.id}`}
                className="viewer-selector__item"
              >
                <div className="viewer-selector__item-name">
                  {item.name || item.source.split("/").pop()}
                </div>
                <div className="viewer-selector__item-meta">
                  <span>{item.language.toUpperCase()}</span>
                  <span>{item.model}</span>
                  <span>{formatDuration(item.duration_sec)}</span>
                  <span>{item.created_at}</span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
