import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import "./styles.css";

const isViewer = (import.meta as any).env?.VITE_APP_MODE === "viewer";

const AppComponent = isViewer
  ? React.lazy(() => import("./AppViewer"))
  : React.lazy(() => import("./App"));

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <BrowserRouter>
      <React.Suspense fallback={null}>
        <AppComponent />
      </React.Suspense>
    </BrowserRouter>
  </React.StrictMode>
);
