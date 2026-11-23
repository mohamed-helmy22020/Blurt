import { describe, it, expect } from "vitest";
import type { Express } from "express";
import request from "supertest";
import { createApp } from "../src/app.js";
import type { ChangeRepository } from "../src/models/sync/in-memory.js";
import { InMemoryUserRepository, InMemorySessionRepository } from "../src/models/auth/in-memory.js";

async function register(app: Express) {
  const res = await request(app).post("/api/v1/auth/register").send({
    email: "a@b.com",
    password: "password123456",
  });
  return res.body.accessToken as string;
}

describe("sync", () => {
  it("records a thought.created change on create", async () => {
    const app = createApp();
    const token = await register(app);
    await request(app)
      .post("/api/v1/thoughts")
      .set("Authorization", `Bearer ${token}`)
      .send({ id: "t1", text: "hello", createdAt: new Date().toISOString() });

    const changes = await request(app)
      .get("/api/v1/sync/changes?since=0")
      .set("Authorization", `Bearer ${token}`);
    expect(changes.status).toBe(200);
    expect(changes.body.changes).toHaveLength(1);
    expect(changes.body.changes[0].type).toBe("thought.created");
    expect(changes.body.changes[0].thoughtId).toBe("t1");
  });

  it("records a thought.deleted change on delete", async () => {
    const app = createApp();
    const token = await register(app);
    await request(app)
      .post("/api/v1/thoughts")
      .set("Authorization", `Bearer ${token}`)
      .send({ id: "t1", text: "hello", createdAt: new Date().toISOString() });
    await request(app).delete("/api/v1/thoughts/t1").set("Authorization", `Bearer ${token}`);

    const changes = await request(app)
      .get("/api/v1/sync/changes?since=0")
      .set("Authorization", `Bearer ${token}`);
    expect(changes.status).toBe(200);
    const types = (changes.body.changes as Array<{ type: string }>).map((c) => c.type);
    expect(types).toContain("thought.deleted");
  });

  it("returns seq and supports since cursor", async () => {
    const app = createApp();
    const token = await register(app);
    await request(app)
      .post("/api/v1/thoughts")
      .set("Authorization", `Bearer ${token}`)
      .send({ id: "t1", text: "hello", createdAt: new Date().toISOString() });

    const first = await request(app)
      .get("/api/v1/sync/changes?since=0")
      .set("Authorization", `Bearer ${token}`);
    expect(first.status).toBe(200);
    const seq = first.body.seq as number;
    expect(seq).toBeGreaterThanOrEqual(1);

    const empty = await request(app)
      .get(`/api/v1/sync/changes?since=${seq}`)
      .set("Authorization", `Bearer ${token}`);
    expect(empty.status).toBe(200);
    expect(empty.body.changes).toHaveLength(0);

    await request(app)
      .post("/api/v1/thoughts")
      .set("Authorization", `Bearer ${token}`)
      .send({ id: "t2", text: "hello2", createdAt: new Date().toISOString() });

    const second = await request(app)
      .get(`/api/v1/sync/changes?since=${seq}`)
      .set("Authorization", `Bearer ${token}`);
    expect(second.status).toBe(200);
    expect(second.body.changes.length).toBeGreaterThanOrEqual(1);
    expect(second.body.seq).toBeGreaterThan(seq);
  });

  it("returns 410 for an expired cursor", async () => {
    const expiredRepo: ChangeRepository = {
      append: async () => ({ seq: 1, type: "thought.created", thoughtId: "x", createdAt: new Date().toISOString() }),
      listSince: async () => ({ changes: [], seq: 1, expired: true }),
      getSeq: async () => 1,
      deleteByUser: async () => {},
    };
    const app = createApp({
      users: new InMemoryUserRepository(),
      sessions: new InMemorySessionRepository(),
      changes: expiredRepo,
    });
    // need a valid token; register first using default? createApp with changes only loses users. Use in-memory users default by passing changes only? createApp merges. We'll register against same app.
    const reg = await request(app).post("/api/v1/auth/register").send({
      email: "a@b.com",
      password: "password123456",
    });
    const token = reg.body.accessToken as string;
    const res = await request(app)
      .get("/api/v1/sync/changes?since=1")
      .set("Authorization", `Bearer ${token}`);
    expect(res.status).toBe(410);
    expect(res.body.error.code).toBe("gone");
  });
});