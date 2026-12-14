/**
 * @file main.tsx
 * @description Application entry point. Mounts the root React component (App)
 * into the DOM element with id "root" defined in index.html.
 *
 * React.StrictMode is enabled to surface potential problems during development
 * (double-invokes effects, warns about deprecated APIs, etc.).
 */

/*
 * ВАЖНО: colabo-init мора бити импортован ПРИЈЕ свих модула који
 * користе @colabo-knalledge/i-core-services, јер иницијализује
 * @colabo-utils/i-config са serverUrl конфигурацијом.
 */
import "./colabo-init";

import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";

/**
 * The DOM element where the React tree is mounted.
 * This must match the <div id="root"> in index.html.
 */
const rootElement = document.getElementById("root");

if (!rootElement) {
  throw new Error(
    'Root element not found. Make sure index.html contains <div id="root"></div>.'
  );
}

/* Create and render the React root */
createRoot(rootElement).render(
  <StrictMode>
    <App />
  </StrictMode>
);
