/**
 * @file main.tsx
 * @description Application entry point — mounts React into the DOM.
 *
 * REACT CONCEPT — Entry Point:
 * This file is where React takes control of the HTML page.
 * createRoot() creates a React root attached to the DOM element with id="root"
 * (defined in index.html). All React components render inside this element.
 *
 * REACT CONCEPT — StrictMode:
 * StrictMode is a development-only wrapper that helps find bugs:
 * - Runs effects twice to catch side effects that need cleanup
 * - Warns about deprecated APIs
 * - Has no effect in production builds
 */

import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './styles/index.css'
import App from './App'

/**
 * document.getElementById('root')! gets the <div id="root"> from index.html.
 * The ! (non-null assertion) tells TypeScript "this element definitely exists".
 *
 * createRoot() creates a React rendering root.
 * .render() starts rendering the App component into the DOM.
 */
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
