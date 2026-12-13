import { useEffect } from "react";
import { Routes, Route, Link, useLocation } from "react-router-dom";
import { ViewerSelector } from "./components/ViewerSelector";
import { TranscriptionViewer } from "./components/TranscriptionViewer";

export default function AppViewer() {
  const location = useLocation();
  useEffect(() => { document.title = "Magic-Oak Viewer"; }, []);
  return (
    <div className="app">
      <nav className="app__nav">
        <Link to="/viewer" className={`app__nav-link ${location.pathname === "/viewer" ? "app__nav-link--active" : ""}`}>
          Transcription Viewer
        </Link>
      </nav>
      <Routes>
        <Route path="/viewer" element={<ViewerSelector />} />
        <Route path="/viewer/:id" element={<TranscriptionViewer />} />
        <Route path="*" element={<ViewerSelector />} />
      </Routes>
    </div>
  );
}
