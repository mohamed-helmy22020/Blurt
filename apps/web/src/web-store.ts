import type { AuthState, BlurtStore, ExportFormat, ListResult, SessionInfo, Thought, User } from "@blurt/core";
import { formatThoughtsChronologically, searchThoughts } from "@blurt/core";
import { ApiError, ThoughtsApi, UnauthorizedError, isRetriableError } from "./api.js";
import type { WebAuth } from "./web-auth.js";

export const WEB_PAGE_SIZE = 30;

function byNewest(a: Thought, b: Thought): number {
  return b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id);
}

/**
 * Browser store backed by the server's paged thoughts API. Only requested pages
 * are held in memory; writes that fail while offline or on 5xx go to an outbox.
 */
export class WebBlurtStore implements BlurtStore {
  private thoughts: Thought[] = [];
  private pending: Thought[] = [];
  private nextCursor: string | undefined;
  private readonly api: ThoughtsApi;

  constructor(private readonly auth: WebAuth, baseUrl: string) {
    this.api = new ThoughtsApi(baseUrl, () => auth.getAccessToken());
    auth.onAuthStateChange(() => this.resetLocal());
  }

  private resetLocal(): void {
    this.thoughts = [];
    this.pending = [];
    this.nextCursor = undefined;
  }

  getAuthState(): AuthState {
    return this.auth.getAuthState();
  }

  onAuthStateChange(listener: (state: AuthState) => void): () => void {
    return this.auth.onAuthStateChange(listener);
  }

  getAccount(): User | null { return this.auth.getAccount(); }

  init(): Promise<void> {
    return this.auth.init();
  }

  register(email: string, password: string): Promise<User> {
    return this.auth.register(email, password);
  }

  login(email: string, password: string): Promise<User> {
    return this.auth.login(email, password);
  }

  logout(): Promise<void> {
    return this.auth.logout();
  }

  listSessions(): Promise<SessionInfo[]> {
    return this.auth.listSessions();
  }

  revokeSession(id: string): Promise<void> {
    return this.auth.revokeSession(id);
  }

  requestPasswordReset(email: string): Promise<void> {
    return this.auth.requestPasswordReset(email);
  }

  confirmPasswordReset(email: string, code: string, password: string): Promise<void> {
    return this.auth.confirmPasswordReset(email, code, password);
  }

  getLoadedThoughts(): Thought[] {
    const merged = new Map<string, Thought>();
    for (const thought of [...this.pending, ...this.thoughts]) {
      if (!merged.has(thought.id)) merged.set(thought.id, thought);
    }
    return [...merged.values()].sort(byNewest);
  }

  getNextCursor(): string | undefined { return this.nextCursor; }

  async listThoughts(options?: { cursor?: string; limit?: number }): Promise<ListResult> {
    const page = await this.auth.withAuth(() =>
      this.api.list(options?.cursor, options?.limit ?? WEB_PAGE_SIZE),
    );
    if (options?.cursor) {
      const known = new Set(this.thoughts.map((t) => t.id));
      this.thoughts = [...this.thoughts, ...page.items.filter((t) => !known.has(t.id))].sort(byNewest);
    } else {
      const fromServer = new Set(page.items.map((t) => t.id));
      this.pending = this.pending.filter((t) => !fromServer.has(t.id));
      this.thoughts = page.items;
    }
    this.nextCursor = page.nextCursor;
    return {
      items: this.getLoadedThoughts(),
      ...(page.nextCursor ? { nextCursor: page.nextCursor } : {}),
    };
  }

  private queuePending(thought: Thought): Thought {
    const queued = { ...thought, savedLocally: true };
    if (!this.pending.some((t) => t.id === thought.id)) {
      this.pending = [queued, ...this.pending];
    }
    return queued;
  }

  async saveThought(text: string, idempotencyKey: string): Promise<Thought> {
    if (!text.trim() || text.length > 10000) throw new Error("invalid thought text");
    const existing = [...this.pending, ...this.thoughts].find(
      (t) => t.idempotencyKey === idempotencyKey || t.id === idempotencyKey,
    );
    if (existing) return existing;

    const thought: Thought = {
      id: idempotencyKey,
      text,
      createdAt: new Date().toISOString(),
      idempotencyKey,
    };
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      return this.queuePending(thought);
    }
    try {
      const saved = await this.auth.withAuth(() => this.api.create(thought));
      this.thoughts = [saved, ...this.thoughts.filter((t) => t.id !== saved.id)].sort(byNewest);
      return saved;
    } catch (err) {
      if (err instanceof UnauthorizedError) throw err;
      if (isRetriableError(err)) return this.queuePending(thought);
      throw err;
    }
  }

  async deleteThought(id: string): Promise<void> {
    this.thoughts = this.thoughts.filter((t) => t.id !== id);
    this.pending = this.pending.filter((t) => t.id !== id);
    try {
      await this.auth.withAuth(() => this.api.remove(id));
    } catch (err) {
      if (err instanceof ApiError && err.status < 500) throw err;
      // Offline or server failure: keep the optimistic local removal.
    }
  }

  async searchThoughts(query: string): Promise<Thought[]> {
    return searchThoughts(this.getLoadedThoughts(), query, 50);
  }

  async sync(): Promise<void> {
    await this.flushPending();
    await this.listThoughts();
  }

  async flushPending(): Promise<void> {
    if (this.pending.length === 0 || !this.auth.getAccessToken()) return;
    if (typeof navigator !== "undefined" && navigator.onLine === false) return;
    const remaining: Thought[] = [];
    for (const thought of this.pending) {
      try {
        const saved = await this.auth.withAuth(() => this.api.create(thought));
        this.thoughts = [saved, ...this.thoughts.filter((t) => t.id !== saved.id)].sort(byNewest);
      } catch {
        remaining.push(thought);
      }
    }
    this.pending = remaining;
  }

  getPendingCount(): number { return this.pending.length; }

  async exportAll(format: ExportFormat): Promise<string> {
    const all = this.getLoadedThoughts();
    if (format === "json") {
      return JSON.stringify(
        all.map((t) => ({
          id: t.id,
          text: t.text,
          createdAt: t.createdAt,
          ...(t.receivedAt ? { receivedAt: t.receivedAt } : {}),
        })),
        null,
        2,
      );
    }
    return formatThoughtsChronologically(all, format === "markdown" ? "\n\n" : "\n");
  }

  deleteAccount(password: string): Promise<void> {
    return this.auth.deleteAccount(password);
  }
}
