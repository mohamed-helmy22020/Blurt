import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

export default defineConfig({
  resolve: {
    alias: {
      "node:sqlite": fileURLToPath(new URL("./test/sqlite-shim.ts", import.meta.url)),
    },
  },
  test: { environment: "node" },
});
