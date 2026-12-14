/**
 * @file vite.config.ts
 * @description Vite build tool configuration.
 *
 * Vite is the build tool and dev server for the React frontend.
 * It's like webpack but much faster — it uses native ES modules in development
 * and Rollup for production builds.
 *
 * KEY CONFIGURATION: The proxy setting below forwards all /api requests
 * from the Vite dev server (localhost:5173) to the Laravel backend (localhost:8000).
 * This avoids CORS issues during development — the browser thinks it's making
 * requests to the same origin (localhost:5173), but Vite forwards them to Laravel.
 */

import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  /**
   * plugins: Vite plugins to use.
   * @vitejs/plugin-react enables:
   * - JSX/TSX transformation (converting <Component /> to React.createElement)
   * - Fast Refresh (hot module replacement that preserves component state)
   * - Automatic React import (no need for `import React from 'react'` in every file)
   */
  plugins: [react()],

  server: {
    /** Port for the Vite development server */
    port: 5173,

    /**
     * Proxy configuration: forward /api requests to the Laravel backend.
     *
     * Without this, the browser would make requests to http://localhost:5173/api/todos,
     * which doesn't exist. The proxy intercepts these and forwards them to
     * http://localhost:8000/api/todos, then returns the response.
     *
     * In production, you'd configure nginx/Apache to do this instead.
     *
     * changeOrigin: true changes the Host header to match the target.
     * This is needed because Laravel might check the Host header for
     * URL generation and security checks.
     */
    proxy: {
      '/api': {
        target: 'http://localhost:8000',
        changeOrigin: true,
      },
    },
  },
})
