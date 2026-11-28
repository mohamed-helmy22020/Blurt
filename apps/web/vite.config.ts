import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import path from "node:path";

export default defineConfig(({ mode }) => {
  // Use the repo-root .env files, matching the desktop app. Define the value
  // directly so production builds do not depend on runtime environment.
  const envDir = path.resolve(import.meta.dirname, "../..");
  const fileEnv = loadEnv(mode, envDir, "");
  const apiBaseUrl = fileEnv.VITE_API_BASE_URL ?? fileEnv.API_BASE_URL ?? "http://localhost:3000";

  return {
    plugins: [react()],
    envDir,
    define: {
      "import.meta.env.VITE_API_BASE_URL": JSON.stringify(apiBaseUrl),
    },
    server: { port: 5173 },
    build: {
      target: "es2021",
      outDir: "dist",
      emptyOutDir: true,
    },
  };
});
