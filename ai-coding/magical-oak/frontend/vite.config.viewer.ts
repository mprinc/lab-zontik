import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  define: {
    "import.meta.env.VITE_APP_MODE": JSON.stringify("viewer"),
  },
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
