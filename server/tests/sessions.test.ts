import { describe, it, expect } from "vitest";
import type { Express } from "express";
import request from "supertest";
import { createApp } from "../src/app.js";

async function register(app: Express) {
  const res = await request(app).post("/api/v1/auth/register").send({
    email: "a@b.com",
    password: "password123456",
  });
  return res.body.accessToken as string;
}

describe("sessions", () => {
  it("lists sessions for the signed-in user", async () => {
    const app = createApp();
    const token = await register(app);
    const res = await request(app).get("/api/v1/auth/sessions").set("Authorization", `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.sessions).toHaveLength(1);
  });

  it("revokes a session and signs that device out", async () => {
    const app = createApp();
    const reg = await request(app).post("/api/v1/auth/register").send({
      email: "a@b.com",
      password: "password123456",
    });
    const token = reg.body.accessToken as string;
    const refreshToken = reg.body.refreshToken as string;
    const list = await request(app).get("/api/v1/auth/sessions").set("Authorization", `Bearer ${token}`);
    const id = list.body.sessions[0].id as string;
    const del = await request(app).delete(`/api/v1/auth/sessions/${id}`).set("Authorization", `Bearer ${token}`);
    expect(del.status).toBe(204);
    const after = await request(app).get("/api/v1/auth/sessions").set("Authorization", `Bearer ${token}`);
    expect(after.body.sessions).toHaveLength(0);

    const refresh = await request(app).post("/api/v1/auth/refresh").send({ refreshToken });
    expect(refresh.status).toBe(401);
    expect(refresh.body.error.code).toBe("invalid_refresh");
  });

  it("marks the current session and stops listing revoked ones", async () => {
    const app = createApp();
    const reg = await request(app).post("/api/v1/auth/register").send({
      email: "a@b.com",
      password: "password123456",
    });
    const token = reg.body.accessToken as string;
    await request(app).post("/api/v1/auth/login").send({
      email: "a@b.com",
      password: "password123456",
    });

    const before = await request(app).get("/api/v1/auth/sessions").set("Authorization", `Bearer ${token}`);
    expect(before.body.sessions).toHaveLength(2);
    const current = before.body.sessions.find((s: { current: boolean }) => s.current);
    const other = before.body.sessions.find((s: { current: boolean }) => !s.current);
    expect(current).toBeTruthy();
    expect(other?.id).toBeTruthy();

    const del = await request(app)
      .delete(`/api/v1/auth/sessions/${other.id}`)
      .set("Authorization", `Bearer ${token}`);
    expect(del.status).toBe(204);

    const after = await request(app).get("/api/v1/auth/sessions").set("Authorization", `Bearer ${token}`);
    expect(after.body.sessions).toHaveLength(1);
    expect(after.body.sessions[0].id).toBe(current.id);
    expect(after.body.sessions[0].current).toBe(true);
  });
});
