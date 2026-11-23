import { describe, it, expect } from "vitest";
import request from "supertest";
import { createApp } from "../src/app.js";
import { FakeMailer } from "../src/mail/mailer.js";
import { InMemoryUserRepository, InMemorySessionRepository } from "../src/models/auth/in-memory.js";
import { InMemoryPasswordResetRepository } from "../src/models/auth/reset.js";

describe("password reset", () => {
  it("returns generic 200 and sends nothing for unknown account", async () => {
    const mailer = new FakeMailer();
    const app = createApp({
      users: new InMemoryUserRepository(),
      sessions: new InMemorySessionRepository(),
      mailer,
      resets: new InMemoryPasswordResetRepository(),
    });
    const res = await request(app).post("/api/v1/auth/password-reset/request").send({ email: "nope@b.com" });
    expect(res.status).toBe(200);
    expect(mailer.sent).toHaveLength(0);
  });

  it("sends a 6-digit code for an existing account", async () => {
    const mailer = new FakeMailer();
    const users = new InMemoryUserRepository();
    const sessions = new InMemorySessionRepository();
    const app = createApp({ users, sessions, mailer, resets: new InMemoryPasswordResetRepository() });
    await request(app).post("/api/v1/auth/register").send({ email: "a@b.com", password: "password123456" });
    const res = await request(app).post("/api/v1/auth/password-reset/request").send({ email: "a@b.com" });
    expect(res.status).toBe(200);
    expect(mailer.sent).toHaveLength(1);
    expect(mailer.sent[0].code).toMatch(/^\d{6}$/);
  });

  it("confirms reset, revokes sessions, and allows new login", async () => {
    const mailer = new FakeMailer();
    const users = new InMemoryUserRepository();
    const sessions = new InMemorySessionRepository();
    const app = createApp({ users, sessions, mailer, resets: new InMemoryPasswordResetRepository() });
    await request(app).post("/api/v1/auth/register").send({ email: "a@b.com", password: "password123456" });
    const login = await request(app).post("/api/v1/auth/login").send({ email: "a@b.com", password: "password123456" });
    const oldRefresh = login.body.refreshToken;
    await request(app).post("/api/v1/auth/password-reset/request").send({ email: "a@b.com" });
    const code = mailer.sent[0].code;
    const confirm = await request(app).post("/api/v1/auth/password-reset/confirm").send({
      email: "a@b.com",
      code,
      password: "newpassword123456",
    });
    expect(confirm.status).toBe(200);

    const oldRefreshRes = await request(app).post("/api/v1/auth/refresh").send({ refreshToken: oldRefresh });
    expect(oldRefreshRes.status).toBe(401);

    const newLogin = await request(app).post("/api/v1/auth/login").send({ email: "a@b.com", password: "newpassword123456" });
    expect(newLogin.status).toBe(200);
  });

  it("rejects an expired code", async () => {
    const mailer = new FakeMailer();
    const users = new InMemoryUserRepository();
    const sessions = new InMemorySessionRepository();
    const resets = new InMemoryPasswordResetRepository();
    const app = createApp({ users, sessions, mailer, resets });
    await request(app).post("/api/v1/auth/register").send({ email: "a@b.com", password: "password123456" });
    await request(app).post("/api/v1/auth/password-reset/request").send({ email: "a@b.com" });
    const user = await users.findByEmail("a@b.com");
    const record = await resets.findActive(user!.id);
    record!.expiresAt = new Date(Date.now() - 1000).toISOString();
    const code = mailer.sent[0].code;
    const res = await request(app).post("/api/v1/auth/password-reset/confirm").send({
      email: "a@b.com",
      code,
      password: "newpassword123456",
    });
    expect(res.status).toBe(400);
  });

  it("locks after 5 failed attempts", async () => {
    const mailer = new FakeMailer();
    const users = new InMemoryUserRepository();
    const sessions = new InMemorySessionRepository();
    const resets = new InMemoryPasswordResetRepository();
    const app = createApp({ users, sessions, mailer, resets });
    await request(app).post("/api/v1/auth/register").send({ email: "a@b.com", password: "password123456" });
    await request(app).post("/api/v1/auth/password-reset/request").send({ email: "a@b.com" });
    const code = mailer.sent[0].code;
    for (let i = 0; i < 5; i++) {
      const res = await request(app)
        .post("/api/v1/auth/password-reset/confirm")
        .set("X-Forwarded-For", `10.0.0.${i}`)
        .send({
          email: "a@b.com",
          code: "000000",
          password: "newpassword123456",
        });
      expect(res.status).toBe(400);
    }
    const finalRes = await request(app)
      .post("/api/v1/auth/password-reset/confirm")
      .set("X-Forwarded-For", "10.0.0.200")
      .send({
        email: "a@b.com",
        code,
        password: "newpassword123456",
      });
    expect(finalRes.status).toBe(400);
  });

  it("rejects reuse of a code after success", async () => {
    const mailer = new FakeMailer();
    const users = new InMemoryUserRepository();
    const sessions = new InMemorySessionRepository();
    const resets = new InMemoryPasswordResetRepository();
    const app = createApp({ users, sessions, mailer, resets });
    await request(app).post("/api/v1/auth/register").send({ email: "a@b.com", password: "password123456" });
    await request(app).post("/api/v1/auth/password-reset/request").send({ email: "a@b.com" });
    const code = mailer.sent[0].code;
    const first = await request(app).post("/api/v1/auth/password-reset/confirm").send({
      email: "a@b.com",
      code,
      password: "newpassword123456",
    });
    expect(first.status).toBe(200);
    const second = await request(app).post("/api/v1/auth/password-reset/confirm").send({
      email: "a@b.com",
      code,
      password: "anotherpassword123",
    });
    expect(second.status).toBe(400);
  });

  it("rate limits repeated reset requests by IP", async () => {
    const mailer = new FakeMailer();
    const users = new InMemoryUserRepository();
    const sessions = new InMemorySessionRepository();
    const resets = new InMemoryPasswordResetRepository();
    const app = createApp({ users, sessions, mailer, resets });
    await request(app).post("/api/v1/auth/register").send({ email: "a@b.com", password: "password123456" });
    let lastStatus = 0;
    for (let i = 0; i < 6; i++) {
      const res = await request(app).post("/api/v1/auth/password-reset/request").send({ email: "a@b.com" });
      lastStatus = res.status;
    }
    expect(lastStatus).toBe(429);
  });

  it("rejects an invalid code", async () => {
    const mailer = new FakeMailer();
    const users = new InMemoryUserRepository();
    const sessions = new InMemorySessionRepository();
    const app = createApp({ users, sessions, mailer, resets: new InMemoryPasswordResetRepository() });
    await request(app).post("/api/v1/auth/register").send({ email: "a@b.com", password: "password123456" });
    await request(app).post("/api/v1/auth/password-reset/request").send({ email: "a@b.com" });
    const res = await request(app).post("/api/v1/auth/password-reset/confirm").send({
      email: "a@b.com",
      code: "000000",
      password: "newpassword123456",
    });
    expect(res.status).toBe(400);
  });
});
