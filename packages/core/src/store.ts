import type { AuthState, ExportFormat, ListResult, SessionInfo, Thought, User } from "./types.js";

export interface BlurtStore {
  getAuthState(): AuthState;
  onAuthStateChange(listener: (state: AuthState) => void): () => void;

  register(email: string, password: string): Promise<User>;
  login(email: string, password: string): Promise<User>;
  logout(): Promise<void>;

  listThoughts(options?: { cursor?: string; limit?: number }): Promise<ListResult>;
  saveThought(text: string, idempotencyKey: string): Promise<Thought>;
  deleteThought(id: string): Promise<void>;
  searchThoughts(query: string): Promise<Thought[]>;

  sync(): Promise<void>;

  getAccount?(): { id: string; email: string } | null;
  listSessions?(): Promise<SessionInfo[]>;
  revokeSession?(id: string): Promise<void>;
  requestPasswordReset?(email: string): Promise<void>;
  confirmPasswordReset?(email: string, code: string, password: string): Promise<void>;

  getPendingCount(): number;

  downloadSnapshot?(onProgress?: (done: number) => void): Promise<void>;

  subscribeToChanges?(handler: (change: { seq: number; type: string; thoughtId: string; createdAt: string }) => void): () => void;

  reloadFromBackend?(): void;

  exportAll(format: ExportFormat): Promise<string>;
  deleteAccount(password: string): Promise<void>;
}
