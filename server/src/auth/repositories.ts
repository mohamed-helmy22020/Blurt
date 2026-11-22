import { randomUUID } from "node:crypto";
import type { UserRecord, SessionRecord } from "./types.js";

export interface UserRepository {
  findByEmail(email: string): Promise<UserRecord | null>;
  findById(id: string): Promise<UserRecord | null>;
  create(user: Omit<UserRecord, "id">): Promise<UserRecord>;
  updatePassword(id: string, passwordHash: string): Promise<void>;
  delete(id: string): Promise<void>;
}

export interface SessionRepository {
  create(session: Omit<SessionRecord, "id">): Promise<SessionRecord>;
  findByTokenHash(hash: string): Promise<SessionRecord | null>;
  revoke(id: string, reason?: "rotation" | "revoked"): Promise<void>;
  revokeFamily(familyId: string): Promise<void>;
  listByUser(userId: string): Promise<SessionRecord[]>;
  deleteByUser(userId: string): Promise<void>;
}

export class InMemoryUserRepository implements UserRepository {
  private users: UserRecord[] = [];
  async findByEmail(email: string): Promise<UserRecord | null> {
    return this.users.find((u) => u.email === email) ?? null;
  }
  async findById(id: string): Promise<UserRecord | null> {
    return this.users.find((u) => u.id === id) ?? null;
  }
  async create(user: Omit<UserRecord, "id">): Promise<UserRecord> {
    const record: UserRecord = { id: randomUUID(), ...user };
    this.users.push(record);
    return record;
  }
  async updatePassword(id: string, passwordHash: string): Promise<void> {
    const u = this.users.find((x) => x.id === id);
    if (u) u.passwordHash = passwordHash;
  }
  async delete(id: string): Promise<void> {
    this.users = this.users.filter((u) => u.id !== id);
  }
}

export class InMemorySessionRepository implements SessionRepository {
  private sessions: SessionRecord[] = [];
  async create(session: Omit<SessionRecord, "id">): Promise<SessionRecord> {
    const record: SessionRecord = { id: randomUUID(), ...session };
    this.sessions.push(record);
    return record;
  }
  async findByTokenHash(hash: string): Promise<SessionRecord | null> {
    return this.sessions.find((s) => s.refreshTokenHash === hash) ?? null;
  }
  async revoke(id: string, reason?: "rotation" | "revoked"): Promise<void> {
    const s = this.sessions.find((x) => x.id === id);
    if (s) {
      s.revokedAt = new Date().toISOString();
      s.revokedReason = reason ?? "revoked";
    }
  }
  async revokeFamily(familyId: string): Promise<void> {
    for (const s of this.sessions) {
      if (s.familyId === familyId && !s.revokedAt) s.revokedAt = new Date().toISOString();
    }
  }
  async listByUser(userId: string): Promise<SessionRecord[]> {
    return this.sessions.filter((s) => s.userId === userId);
  }
  async deleteByUser(userId: string): Promise<void> {
    this.sessions = this.sessions.filter((s) => s.userId !== userId);
  }
}
