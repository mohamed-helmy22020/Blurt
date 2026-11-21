import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { createServer } from "node:http";
import { createApp } from "../src/app.js";

let server: ReturnType<typeof createServer>;
let base = "";

beforeAll(async () => {
  const app = createApp();
  server = app.listen(0);
  await new Promise<void>((resolve, reject) => {
    server.on("listening", () => resolve());
    server.on("error", reject);
  });
  const address = server.address();
  const port = typeof address === "object" && address ? address.port : 0;
  base = `http://127.0.0.1:${port}`;
});

afterAll(async () => {
  await new Promise<void>((resolve, reject) => {
    server.close((err) => (err ? reject(err) : resolve()));
  });
});

describe("server smoke", () => {
  it("GET /health returns ok", async () => {
    const res = await fetch(`${base}/health`);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ status: "ok" });
  });

  it("GET /ready returns ready", async () => {
    const res = await fetch(`${base}/ready`);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ status: "ready" });
  });

  it("GET /api/v1/ is mounted and returns prefix", async () => {
    const res = await fetch(`${base}/api/v1/`);
    expect(res.status).toBe(200);
    const body = (await res.json()) as { prefix?: string };
    expect(body.prefix).toContain("/api/v1");
  });
});
