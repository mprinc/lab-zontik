import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      input: "index-viewer.html",
    },
  },
  server: {
    host: true,
    port: 8113,
    proxy: {
      "/viewer/files": {
        target: "http://localhost:8112",
        changeOrigin: true,
      },
      "/viewer/list": {
        target: "http://localhost:8112",
        changeOrigin: true,
      },
    },
  },
});
