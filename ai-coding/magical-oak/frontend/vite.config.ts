import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    host: true,
    port: 8103,
    proxy: {
      "/viewer/files": {
        target: "http://localhost:8102",
        changeOrigin: true,
      },
      "/viewer/list": {
        target: "http://localhost:8102",
        changeOrigin: true,
      },
      "/viewer/prepare": {
        target: "http://localhost:8102",
        changeOrigin: true,
      },
    },
  },
});
