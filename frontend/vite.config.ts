import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// The built app is served by the Python backend from backend/static.
export default defineConfig({
  plugins: [react()],
  build: { outDir: "../backend/static", emptyOutDir: true, chunkSizeWarningLimit: 1200 },
  server: { proxy: { "/api": "http://127.0.0.1:8765" } },
});
