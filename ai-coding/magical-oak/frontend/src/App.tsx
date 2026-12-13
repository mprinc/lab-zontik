import { useEffect } from "react";
import { Routes, Route, Link, useLocation } from "react-router-dom";
import { ViewerSelector } from "./components/ViewerSelector";
import { TranscriptionViewer } from "./components/TranscriptionViewer";
import { LiveView } from "./live/LiveView";

export default function App() {
  const location = useLocation();
  useEffect(() => { document.title = "Magic-Oak Full"; }, []);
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
