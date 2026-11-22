import argon2 from "argon2";
import jwt from "jsonwebtoken";
import { randomBytes, createHash } from "node:crypto";
import { env } from "../config/env.js";
import type { UserRepository, SessionRepository } from "./repositories.js";
import type { PasswordResetRepository } from "./password-reset.js";
import type { ThoughtRepository } from "../thoughts/repositories.js";
import type { ChangeRepository } from "../sync/repository.js";
import type { SessionRecord, UserRecord } from "./types.js";

const ACCESS_TTL = "15m";
const REFRESH_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const MAX_SESSIONS = 5;

export type AuthResult = {
  accessToken: string;
  refreshToken: string;
  user: { id: string; email: string };
};

export type AuthServiceOptions = {
  thoughts?: ThoughtRepository | undefined;
  changes?: ChangeRepository | undefined;
  resets?: PasswordResetRepository | undefined;
};

export class AuthService {
  constructor(
    private readonly users: UserRepository,
    private readonly sessions: SessionRepository,
    private readonly options: AuthServiceOptions = {},
  ) {}

  async register(email: string, password: string, userAgent?: string): Promise<AuthResult> {
    const normalized = email.trim().toLowerCase();
    const existing = await this.users.findByEmail(normalized);
    if (existing) throw new AuthError("conflict", "Account already exists");
    const passwordHash = await argon2.hash(password, {
      type: argon2.argon2id,
      memoryCost: 19456,
      timeCost: 2,
      parallelism: 1,
    });
    const user = await this.users.create({
      email: normalized,
      passwordHash,
      createdAt: new Date().toISOString(),
      nextSeq: 0,
    });
    return this.createSession(user, userAgent);
  }

  async login(email: string, password: string, userAgent?: string): Promise<AuthResult> {
    const normalized = email.trim().toLowerCase();
    const user = await this.users.findByEmail(normalized);
    if (!user) throw new AuthError("invalid_credentials", "Invalid email or password");
    const ok = await argon2.verify(user.passwordHash, password);
    if (!ok) throw new AuthError("invalid_credentials", "Invalid email or password");
    // enforce session cap
    const active = await this.sessions.listByUser(user.id);
    const live = active.filter((s) => !s.revokedAt && new Date(s.expiresAt) > new Date());
    if (live.length >= MAX_SESSIONS) {
      const oldest = [...live].sort((a, b) => a.createdAt.localeCompare(b.createdAt))[0];
      if (oldest) await this.sessions.revoke(oldest.id, "revoked");
    }
    return this.createSession(user, userAgent);
  }

  async refresh(refreshToken: string): Promise<AuthResult> {
    const hash = hashToken(refreshToken);
    const session = await this.sessions.findByTokenHash(hash);
    if (!session) throw new AuthError("invalid_refresh", "Invalid refresh token");
    if (session.revokedAt) {
      if (session.revokedReason === "rotation") {
        await this.sessions.revokeFamily(session.familyId);
        throw new AuthError("reuse_detected", "Refresh token reuse detected");
      }
      throw new AuthError("invalid_refresh", "Session revoked");
    }
    if (new Date(session.expiresAt) <= new Date()) {
      throw new AuthError("expired_refresh", "Refresh token expired");
    }
    const user = await this.users.findById(session.userId);
    if (!user) throw new AuthError("invalid_refresh", "Invalid refresh token");

    // rotate
    await this.sessions.revoke(session.id, "rotation");
    const familyId = session.familyId;
    const newRefresh = randomBytes(48).toString("base64url");
    const newHash = hashToken(newRefresh);
    const rotated: Omit<SessionRecord, "id"> = {
      userId: user.id,
      refreshTokenHash: newHash,
      familyId,
      createdAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + REFRESH_TTL_MS).toISOString(),
      lastUsedAt: new Date().toISOString(),
    };
    if (session.userAgent) rotated.userAgent = session.userAgent;
    await this.sessions.create(rotated);
    const accessToken = jwt.sign({ sub: user.id }, env.JWT_SECRET, { expiresIn: ACCESS_TTL });
    return { accessToken, refreshToken: newRefresh, user: { id: user.id, email: user.email } };
  }

  async logout(refreshToken: string): Promise<void> {
    const hash = hashToken(refreshToken);
    const session = await this.sessions.findByTokenHash(hash);
    if (session) await this.sessions.revoke(session.id, "revoked");
  }

  async deleteAccount(userId: string, password: string): Promise<void> {
    const user = await this.users.findById(userId);
    if (!user) throw new AuthError("invalid_credentials", "Invalid email or password");
    const ok = await argon2.verify(user.passwordHash, password);
    if (!ok) throw new AuthError("invalid_credentials", "Invalid email or password");
    if (this.options.thoughts) await this.options.thoughts.deleteByUser(userId);
    if (this.options.changes) await this.options.changes.deleteByUser(userId);
    await this.sessions.deleteByUser(userId);
    if (this.options.resets) await this.options.resets.deleteByUser(userId);
    await this.users.delete(userId);
  }

  private async createSession(user: UserRecord, userAgent?: string): Promise<AuthResult> {
    const refreshToken = randomBytes(48).toString("base64url");
    const familyId = randomBytes(16).toString("hex");
    const created: Omit<SessionRecord, "id"> = {
      userId: user.id,
      refreshTokenHash: hashToken(refreshToken),
      familyId,
      createdAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + REFRESH_TTL_MS).toISOString(),
      lastUsedAt: new Date().toISOString(),
    };
    if (userAgent) created.userAgent = userAgent;
    await this.sessions.create(created);
    const accessToken = jwt.sign({ sub: user.id }, env.JWT_SECRET, { expiresIn: ACCESS_TTL });
    return { accessToken, refreshToken, user: { id: user.id, email: user.email } };
  }
}

export class AuthError extends Error {
  constructor(public readonly code: string, message: string) {
    super(message);
  }
}

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}
