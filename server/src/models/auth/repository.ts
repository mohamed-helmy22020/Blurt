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
