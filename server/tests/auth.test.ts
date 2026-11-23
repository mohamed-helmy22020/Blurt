import { describe, it, expect } from "vitest";
import request from "supertest";
import { createApp } from "../src/app.js";

describe("auth", () => {
  it("registers a user", async () => {
    const app = createApp();
    const res = await request(app).post("/api/v1/auth/register").send({
      email: "a@b.com",
      password: "password123456",
    });
    expect(res.status).toBe(201);
    expect(res.body.accessToken).toBeTruthy();
    expect(res.body.refreshToken).toBeTruthy();
  });

  it("rejects short passwords", async () => {
    const app = createApp();
    const res = await request(app).post("/api/v1/auth/register").send({
      email: "a@b.com",
      password: "short",
    });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("validation_error");
  });

  it("logs in with valid credentials", async () => {
    const app = createApp();
    await request(app).post("/api/v1/auth/register").send({
      email: "a@b.com",
      password: "password123456",
    });
    const res = await request(app).post("/api/v1/auth/login").send({
      email: "a@b.com",
      password: "password123456",
    });
    expect(res.status).toBe(200);
    expect(res.body.accessToken).toBeTruthy();
  });

  it("rejects invalid credentials", async () => {
    const app = createApp();
    await request(app).post("/api/v1/auth/register").send({
      email: "a@b.com",
      password: "password123456",
    });
    const res = await request(app).post("/api/v1/auth/login").send({
      email: "a@b.com",
      password: "wrongpassword123",
    });
    expect(res.status).toBe(401);
  });

  it("refreshes and rotates tokens", async () => {
    const app = createApp();
    const reg = await request(app).post("/api/v1/auth/register").send({
      email: "a@b.com",
      password: "password123456",
    });
    const res = await request(app).post("/api/v1/auth/refresh").send({
      refreshToken: reg.body.refreshToken,
    });
    expect(res.status).toBe(200);
    expect(res.body.refreshToken).not.toBe(reg.body.refreshToken);
  });

  it("detects refresh token reuse", async () => {
    const app = createApp();
    const reg = await request(app).post("/api/v1/auth/register").send({
      email: "a@b.com",
      password: "password123456",
    });
    await request(app).post("/api/v1/auth/refresh").send({
      refreshToken: reg.body.refreshToken,
    });
    const res = await request(app).post("/api/v1/auth/refresh").send({
      refreshToken: reg.body.refreshToken,
    });
    expect(res.status).toBe(401);
  });

  it("rate limits repeated registrations by IP", async () => {
    const app = createApp();
    let lastStatus = 0;
    for (let i = 0; i < 6; i++) {
      const res = await request(app).post("/api/v1/auth/register").send({
        email: `u${i}@b.com`,
        password: "password123456",
      });
      lastStatus = res.status;
    }
    expect(lastStatus).toBe(429);
  });

  it("rate limits repeated logins", async () => {
    const app = createApp();
    await request(app).post("/api/v1/auth/register").send({
      email: "a@b.com",
      password: "password123456",
    });
    let lastStatus = 0;
    for (let i = 0; i < 6; i++) {
      const res = await request(app).post("/api/v1/auth/login").send({
        email: "a@b.com",
        password: "wrongpassword123",
      });
      lastStatus = res.status;
    }
    expect(lastStatus).toBe(429);
  });

  it("logs out", async () => {
    const app = createApp();
    const reg = await request(app).post("/api/v1/auth/register").send({
      email: "a@b.com",
      password: "password123456",
    });
    const res = await request(app).post("/api/v1/auth/logout").send({
      refreshToken: reg.body.refreshToken,
    });
    expect(res.status).toBe(204);
  });
});
