/**
 * @file vitest.config.ts
 * @description Vitest configuration for frontend unit and component tests.
 *
 * Vitest is a Vite-native test runner — it reuses Vite's transform pipeline,
 * so TypeScript, JSX, and CSS modules work out of the box without extra config.
 *
 * We use jsdom as the test environment to simulate a browser DOM.
 * This lets us test React components (which need document, window, etc.)
 * without a real browser.
 */

import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],

  test: {
    /**
     * 'jsdom' simulates a browser environment in Node.js.
     * React components need DOM APIs (document.createElement, etc.)
     * which don't exist in Node.js by default.
     *
     * Alternative: 'happy-dom' is faster but less compatible.
     */
    environment: 'jsdom',

    /**
     * Global test setup file — runs before all tests.
     * Used to set up @testing-library/jest-dom matchers
     * (toBeInTheDocument, toHaveTextContent, etc.)
     */
    setupFiles: ['./tests/setup.ts'],

    /**
     * globals: true makes Vitest's API (describe, it, expect, vi) available
     * globally without importing them. This is needed for @testing-library/jest-dom
     * which extends the global expect object.
     *
     * Without this, you'd get "expect is not defined" errors in the setup file.
     */
    globals: true,

    /**
     * Where to find test files.
     * Matches files ending in .test.ts or .test.tsx inside the tests/ directory.
     */
    include: ['tests/**/*.test.{ts,tsx}'],
  },
});
