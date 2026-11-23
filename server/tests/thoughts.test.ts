import { describe, it, expect } from "vitest";
import type { Express } from "express";
import request from "supertest";
import { createApp } from "../src/app.js";
import type { ThoughtRecord } from "../src/models/thoughts/types.js";

async function register(app: Express) {
  const res = await request(app).post("/api/v1/auth/register").send({
    email: "a@b.com",
    password: "password123456",
  });
  return res.body.accessToken as string;
}

describe("thoughts", () => {
  it("creates and lists a thought", async () => {
    const app = createApp();
    const token = await register(app);
    const create = await request(app)
      .post("/api/v1/thoughts")
      .set("Authorization", `Bearer ${token}`)
      .send({ id: "018f", text: "hello", createdAt: new Date().toISOString() });
    expect(create.status).toBe(201);

    const list = await request(app)
      .get("/api/v1/thoughts")
      .set("Authorization", `Bearer ${token}`);
    expect(list.status).toBe(200);
    expect(list.body.items).toHaveLength(1);
    expect(list.body.items[0].text).toBe("hello");
  });

  it("is idempotent on id", async () => {
    const app = createApp();
    const token = await register(app);
    const body = { id: "018f", text: "hello", createdAt: new Date().toISOString() };
    await request(app).post("/api/v1/thoughts").set("Authorization", `Bearer ${token}`).send(body);
    const second = await request(app).post("/api/v1/thoughts").set("Authorization", `Bearer ${token}`).send(body);
    expect(second.status).toBeLessThan(300);
    const list = await request(app).get("/api/v1/thoughts").set("Authorization", `Bearer ${token}`);
    expect(list.body.items).toHaveLength(1);
  });

  it("paginates with cursor", async () => {
    const app = createApp();
    const token = await register(app);
    for (let i = 0; i < 3; i++) {
      await request(app)
        .post("/api/v1/thoughts")
        .set("Authorization", `Bearer ${token}`)
        .send({ id: `id-${i}`, text: `t${i}`, createdAt: new Date(Date.now() + i).toISOString() });
    }
    const first = await request(app)
      .get("/api/v1/thoughts?limit=2")
      .set("Authorization", `Bearer ${token}`);
    expect(first.body.items).toHaveLength(2);
    expect(first.body.nextCursor).toBeTruthy();
    const second = await request(app)
      .get(`/api/v1/thoughts?limit=2&cursor=${encodeURIComponent(first.body.nextCursor)}`)
      .set("Authorization", `Bearer ${token}`);
    expect(second.body.items).toHaveLength(1);
  });

  it("downloads a full snapshot across pages", async () => {
    const app = createApp();
    const token = await register(app);
    const total = 120;
    const ids: string[] = [];
    for (let i = 0; i < total; i++) {
      const id = `018f-${i.toString().padStart(4, "0")}`;
      ids.push(id);
      await request(app)
        .post("/api/v1/thoughts")
        .set("Authorization", `Bearer ${token}`)
        .send({ id, text: `t${i}`, createdAt: new Date(Date.now() + i).toISOString() });
    }

    const collected: ThoughtRecord[] = [];
    let cursor: string | undefined;
    do {
      const url = cursor
        ? `/api/v1/thoughts?limit=50&cursor=${encodeURIComponent(cursor)}`
        : `/api/v1/thoughts?limit=50`;
      const res = await request(app).get(url).set("Authorization", `Bearer ${token}`);
      expect(res.status).toBe(200);
      collected.push(...res.body.items);
      cursor = res.body.nextCursor;
    } while (cursor);

    expect(collected).toHaveLength(total);
    const seen = new Set(collected.map((t) => t.id));
    expect(seen.size).toBe(total);

    // newest-first across pages
    for (let i = 1; i < collected.length; i++) {
      const prev = collected[i - 1];
      const curr = collected[i];
      const cmp =
        prev.createdAt > curr.createdAt ||
        (prev.createdAt === curr.createdAt && prev.id > curr.id);
      expect(cmp).toBe(true);
    }
  });

  it("replayed create does not duplicate", async () => {
    const app = createApp();
    const token = await register(app);
    const body = { id: "replay-1", text: "hello", createdAt: new Date().toISOString() };
    const first = await request(app).post("/api/v1/thoughts").set("Authorization", `Bearer ${token}`).send(body);
    const replay = await request(app).post("/api/v1/thoughts").set("Authorization", `Bearer ${token}`).send(body);
    expect(replay.body.id).toBe(first.body.id);
    const list = await request(app).get("/api/v1/thoughts").set("Authorization", `Bearer ${token}`);
    expect(list.body.items).toHaveLength(1);
  });

  it("deletes a thought", async () => {
    const app = createApp();
    const token = await register(app);
    await request(app)
      .post("/api/v1/thoughts")
      .set("Authorization", `Bearer ${token}`)
      .send({ id: "018f", text: "hello", createdAt: new Date().toISOString() });
    const del = await request(app)
      .delete("/api/v1/thoughts/018f")
      .set("Authorization", `Bearer ${token}`);
    expect(del.status).toBe(204);
    const list = await request(app).get("/api/v1/thoughts").set("Authorization", `Bearer ${token}`);
    expect(list.body.items).toHaveLength(0);
  });
});
