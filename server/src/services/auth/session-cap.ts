import type { SessionRepository } from "../../models/auth/repository.js";

const MAX_SESSIONS = 5;

// Revoke the oldest live session once the cap is reached.
export async function enforceSessionCap(sessions: SessionRepository, userId: string): Promise<void> {
  const active = await sessions.listByUser(userId);
  const live = active.filter((s) => !s.revokedAt && new Date(s.expiresAt) > new Date());
  if (live.length < MAX_SESSIONS) return;
  const oldest = [...live].sort((a, b) => a.createdAt.localeCompare(b.createdAt))[0];
  if (oldest) await sessions.revoke(oldest.id, "revoked");
}
