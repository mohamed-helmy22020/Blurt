import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import path from "node:path";

export default defineConfig(({ mode }) => {
  // Load only from repo-root .env files; do not let system VITE_* env leak in.
  const envDir = path.resolve(import.meta.dirname, "../..");
  const fileEnv = loadEnv(mode, envDir, "");
  const apiBaseUrl = fileEnv.VITE_API_BASE_URL ?? fileEnv.API_BASE_URL ?? "http://localhost:3000";

  return {
    plugins: [react()],
    clearScreen: false,
    server: { port: 1420, strictPort: true },
    envDir,
    envPrefix: ["TAURI_"],
    define: {
      "import.meta.env.VITE_API_BASE_URL": JSON.stringify(apiBaseUrl),
    },
    build: { target: "es2021", outDir: "dist", emptyOutDir: true },
  };
});
