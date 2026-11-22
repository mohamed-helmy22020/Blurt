import argon2 from "argon2";
import { hashResetCode, generateResetCode } from "./password-reset.js";
import type { PasswordResetRepository } from "./password-reset.js";
import type { UserRepository, SessionRepository } from "./repositories.js";
import type { Mailer } from "../mail/mailer.js";
import { AuthError } from "./service.js";

const CODE_TTL_MS = 10 * 60 * 1000;
const MAX_ATTEMPTS = 5;

export class ResetService {
  constructor(
    private readonly users: UserRepository,
    private readonly sessions: SessionRepository,
    private readonly resets: PasswordResetRepository,
    private readonly mailer: Mailer,
  ) {}

  async request(email: string): Promise<void> {
    const normalized = email.trim().toLowerCase();
    const user = await this.users.findByEmail(normalized);
    if (!user) return; // generic
    const existing = await this.resets.findActive(user.id);
    if (existing) await this.resets.markUsed(existing.id);
    const code = generateResetCode();
    await this.resets.create({
      userId: user.id,
      codeHash: hashResetCode(code),
      createdAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + CODE_TTL_MS).toISOString(),
      attempts: 0,
    });
    await this.mailer.sendResetCode(normalized, code);
  }

  async confirm(email: string, code: string, newPassword: string): Promise<void> {
    const normalized = email.trim().toLowerCase();
    const user = await this.users.findByEmail(normalized);
    if (!user) throw new AuthError("invalid_reset", "Invalid or expired code");
    const record = await this.resets.findActive(user.id);
    if (!record) throw new AuthError("invalid_reset", "Invalid or expired code");
    if (record.attempts >= MAX_ATTEMPTS) throw new AuthError("too_many_attempts", "Too many attempts");
    if (hashResetCode(code) !== record.codeHash) {
      await this.resets.incrementAttempts(record.id);
      throw new AuthError("invalid_reset", "Invalid or expired code");
    }
    const passwordHash = await argon2.hash(newPassword, {
      type: argon2.argon2id,
      memoryCost: 19456,
      timeCost: 2,
      parallelism: 1,
    });
    await this.users.updatePassword(user.id, passwordHash);
    // revoke all sessions
    const sessions = await this.sessions.listByUser(user.id);
    for (const s of sessions) await this.sessions.revoke(s.id, "revoked");
    await this.resets.markUsed(record.id);
  }
}
