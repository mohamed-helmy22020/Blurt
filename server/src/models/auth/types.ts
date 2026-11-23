export type UserRecord = {
  id: string;
  email: string;
  passwordHash: string;
  createdAt: string;
  nextSeq: number;
};

export type SessionRecord = {
  id: string;
  userId: string;
  refreshTokenHash: string;
  familyId: string;
  createdAt: string;
  expiresAt: string;
  revokedAt?: string;
  userAgent?: string;
  lastUsedAt?: string;
  revokedReason?: "rotation" | "revoked";
};
