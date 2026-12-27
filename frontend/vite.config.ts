import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

// The end-to-end tests use their own ports, so they can run while the app is open.
const backendPort = process.env.ACCOUNTABLE_BACKEND_PORT ?? "8000";
const frontendPort = Number(process.env.ACCOUNTABLE_FRONTEND_PORT ?? "5173");

export default defineConfig({
  plugins: [react(), tailwindcss()],
  cacheDir: process.env.ACCOUNTABLE_VITE_CACHE,
  server: {
    host: "127.0.0.1",
    port: frontendPort,
    strictPort: true,
    proxy: { "/api": `http://127.0.0.1:${backendPort}` },
  },
  test: {
    environment: "jsdom",
    pool: "threads",
    setupFiles: "./src/test-setup.ts",
    include: ["src/**/*.test.{ts,tsx}"],
  },
});
