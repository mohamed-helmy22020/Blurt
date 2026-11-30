export type Thought = {
  id: string;
  text: string;
  createdAt: string;
  receivedAt?: string;
  idempotencyKey?: string;
  savedLocally?: boolean;
};

export type User = {
  id: string;
  email: string;
};

export type AuthState = "signed-out" | "signed-in" | "offline";

export type SessionInfo = {
  id: string;
  userAgent: string;
  createdAt: string;
  expiresAt: string;
  revokedAt?: string;
  lastUsedAt: string;
  current?: boolean;
};

export type ExportFormat = "json" | "markdown" | "text";

export type ListResult = {
  items: Thought[];
  nextCursor?: string;
};
