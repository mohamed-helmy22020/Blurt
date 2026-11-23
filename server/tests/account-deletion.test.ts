import { describe, it, expect } from "vitest";
import request from "supertest";
import { createApp } from "../src/app.js";
import { InMemoryUserRepository, InMemorySessionRepository } from "../src/models/auth/in-memory.js";
import { InMemoryPasswordResetRepository } from "../src/models/auth/reset.js";
import { InMemoryThoughtRepository } from "../src/models/thoughts/in-memory.js";
import { InMemoryChangeRepository } from "../src/models/sync/in-memory.js";
import { FakeMailer } from "../src/mail/mailer.js";

describe("account deletion", () => {
  it("requires authentication", async () => {
    const app = createApp();
    const res = await request(app).delete("/api/v1/auth/account").send({ password: "password123456" });
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe("unauthorized");
  });

  it("rejects deletion with a wrong password and keeps the account", async () => {
    const app = createApp();
    const reg = await request(app).post("/api/v1/auth/register").send({
      email: "a@b.com",
      password: "password123456",
    });
    const token = reg.body.accessToken as string;
    const res = await request(app)
      .delete("/api/v1/auth/account")
      .set("Authorization", `Bearer ${token}`)
      .send({ password: "wrongpassword123" });
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe("invalid_credentials");
    const login = await request(app).post("/api/v1/auth/login").send({
      email: "a@b.com",
      password: "password123456",
    });
    expect(login.status).toBe(200);
  });

  it("deletes the account with the correct password and cascades data", async () => {
    const users = new InMemoryUserRepository();
    const sessions = new InMemorySessionRepository();
    const thoughts = new InMemoryThoughtRepository();
    const changes = new InMemoryChangeRepository();
    const resets = new InMemoryPasswordResetRepository();
    const app = createApp({
      users,
      sessions,
      thoughts,
      changes,
      mailer: new FakeMailer(),
      resets,
    });
    const reg = await request(app).post("/api/v1/auth/register").send({
      email: "a@b.com",
      password: "password123456",
    });
    const token = reg.body.accessToken as string;
    const refreshToken = reg.body.refreshToken as string;
    const user = await users.findByEmail("a@b.com");
    const userId = user!.id;

    const thought = await request(app)
      .post("/api/v1/thoughts")
      .set("Authorization", `Bearer ${token}`)
      .send({ id: "t1", text: "hello", createdAt: new Date().toISOString() });
    expect(thought.status).toBe(201);
    const beforeSessions = await request(app)
      .get("/api/v1/auth/sessions")
      .set("Authorization", `Bearer ${token}`);
    expect(beforeSessions.body.sessions).toHaveLength(1);
    const resetReq = await request(app).post("/api/v1/auth/password-reset/request").send({ email: "a@b.com" });
    expect(resetReq.status).toBe(200);

    const del = await request(app)
      .delete("/api/v1/auth/account")
      .set("Authorization", `Bearer ${token}`)
      .send({ password: "password123456" });
    expect(del.status).toBe(204);

    // cascade: user, thoughts, sessions, resets and sync changes are gone
    expect(await users.findById(userId)).toBeNull();
    expect(await users.findByEmail("a@b.com")).toBeNull();
    expect(await sessions.listByUser(userId)).toHaveLength(0);
    expect((await thoughts.list(userId)).items).toHaveLength(0);
    expect(await resets.findActive(userId)).toBeNull();
    expect(await changes.getSeq(userId)).toBe(0);

    // existing sessions for the user no longer resolve
    const afterSessions = await request(app)
      .get("/api/v1/auth/sessions")
      .set("Authorization", `Bearer ${token}`);
    expect(afterSessions.status).toBe(200);
    expect(afterSessions.body.sessions).toHaveLength(0);

    // old credentials no longer work
    const oldLogin = await request(app).post("/api/v1/auth/login").send({
      email: "a@b.com",
      password: "password123456",
    });
    expect(oldLogin.status).toBe(401);
    const oldRefresh = await request(app).post("/api/v1/auth/refresh").send({ refreshToken });
    expect(oldRefresh.status).toBe(401);
    expect(oldRefresh.body.error.code).toBe("invalid_refresh");
  });
});
