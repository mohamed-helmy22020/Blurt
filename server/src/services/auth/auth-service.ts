import type { UserRepository, SessionRepository } from "../../models/auth/repository.js";
import type { PasswordResetRepository } from "../../models/auth/reset.js";
import type { ThoughtRepository } from "../../models/thoughts/repository.js";
import type { ChangeRepository } from "../../models/sync/repository.js";
import type { SessionRecord, UserRecord } from "../../models/auth/types.js";
import { AuthError } from "./auth-error.js";
import { hashPassword, verifyPassword } from "./password.js";
import { enforceSessionCap } from "./session-cap.js";
import { hashToken, newRefreshToken, newFamilyId, refreshExpiry, signAccessToken } from "./tokens.js";

export { AuthError } from "./auth-error.js";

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
    const passwordHash = await hashPassword(password);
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
    const ok = await verifyPassword(user.passwordHash, password);
    if (!ok) throw new AuthError("invalid_credentials", "Invalid email or password");
    await enforceSessionCap(this.sessions, user.id);
    return this.createSession(user, userAgent);
  }

  async refresh(refreshToken: string): Promise<AuthResult> {
    const session = await this.sessions.findByTokenHash(hashToken(refreshToken));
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

    await this.sessions.revoke(session.id, "rotation");
    const newRefresh = newRefreshToken();
    const rotated: Omit<SessionRecord, "id"> = {
      userId: user.id,
      refreshTokenHash: hashToken(newRefresh),
      familyId: session.familyId,
      createdAt: new Date().toISOString(),
      expiresAt: refreshExpiry(),
      lastUsedAt: new Date().toISOString(),
    };
    if (session.userAgent) rotated.userAgent = session.userAgent;
    const rotatedSession = await this.sessions.create(rotated);
    return {
      accessToken: signAccessToken(user.id, rotatedSession.id),
      refreshToken: newRefresh,
      user: { id: user.id, email: user.email },
    };
  }

  async logout(refreshToken: string): Promise<void> {
    const session = await this.sessions.findByTokenHash(hashToken(refreshToken));
    if (session) await this.sessions.revoke(session.id, "revoked");
  }

  async deleteAccount(userId: string, password: string): Promise<void> {
    const user = await this.users.findById(userId);
    if (!user) throw new AuthError("invalid_credentials", "Invalid email or password");
    const ok = await verifyPassword(user.passwordHash, password);
    if (!ok) throw new AuthError("invalid_credentials", "Invalid email or password");
    if (this.options.thoughts) await this.options.thoughts.deleteByUser(userId);
    if (this.options.changes) await this.options.changes.deleteByUser(userId);
    await this.sessions.deleteByUser(userId);
    if (this.options.resets) await this.options.resets.deleteByUser(userId);
    await this.users.delete(userId);
  }

  private async createSession(user: UserRecord, userAgent?: string): Promise<AuthResult> {
    const refreshToken = newRefreshToken();
    const created: Omit<SessionRecord, "id"> = {
      userId: user.id,
      refreshTokenHash: hashToken(refreshToken),
      familyId: newFamilyId(),
      createdAt: new Date().toISOString(),
      expiresAt: refreshExpiry(),
      lastUsedAt: new Date().toISOString(),
    };
    if (userAgent) created.userAgent = userAgent;
    const session = await this.sessions.create(created);
    return {
      accessToken: signAccessToken(user.id, session.id),
      refreshToken,
      user: { id: user.id, email: user.email },
    };
  }
}
