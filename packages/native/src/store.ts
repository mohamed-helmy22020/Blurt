import type { AuthState, BlurtStore, ExportFormat, ListResult, SessionInfo, Thought, User } from "@blurt/core";
import { formatThoughtsChronologically, searchThoughts as searchThoughtsHelper } from "@blurt/core";
import { InMemoryKeychain, InMemoryStorageBackend, type Keychain, type OutboxItem, type StorageBackend } from "./storage.js";
import { AuthClientError, type AuthClient, type AuthTokens } from "./auth.js";

export class LocalBlurtStore implements BlurtStore {
  private backend: StorageBackend;
  private thoughts: Thought[] = [];
  private outbox: OutboxItem[] = [];
  private authState: AuthState = "signed-out";
  private users = new Map<string, { id: string; email: string; password: string }>();
  private currentUser: User | null = null;
  private listeners = new Set<(state: AuthState) => void>();
  private authClient: AuthClient | undefined;
  private keychain: Keychain;
  private accessToken: string | null = null;
  private refreshInFlight: Promise<boolean> | null = null;
  private baseUrl: string | undefined;
  private lastSeq = 0;
  private onThoughtsChange: (() => void) | undefined;

  constructor(
    backend: StorageBackend = new InMemoryStorageBackend(),
    options?: { authClient?: AuthClient; keychain?: Keychain; baseUrl?: string; onThoughtsChange?: () => void },
  ) {
    this.backend = backend;
    this.authClient = options?.authClient;
    this.keychain = options?.keychain ?? new InMemoryKeychain();
    this.baseUrl = options?.baseUrl;
    this.onThoughtsChange = options?.onThoughtsChange;
    this.migrate();
    this.thoughts = this.backend.loadThoughts();
    this.outbox = this.backend.loadOutbox();
    if (typeof window !== "undefined") {
      window.addEventListener("online", () => {
        void this.flushOutbox();
      });
    }
  }

  async init(): Promise<void> {
    if (!this.authClient) return;
    const existingAccess = await this.keychain.getSecret("blurt", "access-token");
    const existingUserRaw = await this.keychain.getSecret("blurt", "user");
    if (existingAccess && existingUserRaw) {
      try {
        this.accessToken = existingAccess;
        this.currentUser = JSON.parse(existingUserRaw) as User;
        if (this.baseUrl) {
          try {
            const res = await this.authenticatedFetch(`${this.baseUrl}/api/v1/auth/sessions`);
            if (res.status === 401) return;
          } catch {
            // offline or network error; keep local auth state
          }
        }
        await this.resumeSession();
        return;
      } catch {
        this.accessToken = null;
        this.currentUser = null;
      }
    }
    const refresh = await this.keychain.getSecret("blurt", "refresh-token");
    if (!refresh) return;
    if (!(await this.refreshSession())) {
      // Only clear if the token we tried is still the current one.
      const current = await this.keychain.getSecret("blurt", "refresh-token");
      if (!current || current === refresh) await this.clearStoredSession();
      this.setAuthState("signed-out");
      return;
    }
    await this.resumeSession();
  }

  private async resumeSession(): Promise<void> {
    this.setAuthState("signed-in");
    const seq = await this.keychain.getSecret("blurt", "last-seq");
    this.lastSeq = seq ? Number(seq) : 0;
    void this.flushOutbox();
  }

  private async persistTokens(tokens: AuthTokens, expectedAccess?: string | null): Promise<void> {
    // A login/register may have completed while refreshing; don't clobber it.
    if (expectedAccess !== undefined && this.accessToken !== expectedAccess) return;
    await this.keychain.setSecret("blurt", "refresh-token", tokens.refreshToken);
    await this.keychain.setSecret("blurt", "access-token", tokens.accessToken);
    await this.keychain.setSecret("blurt", "user", JSON.stringify(tokens.user));
    this.accessToken = tokens.accessToken;
    this.currentUser = tokens.user;
  }

  private async clearStoredSession(): Promise<void> {
    await this.keychain.setSecret("blurt", "refresh-token", "");
    await this.keychain.setSecret("blurt", "access-token", "");
    await this.keychain.setSecret("blurt", "user", "");
  }

  /** Refresh tokens rotate on use, so concurrent refreshes must be serialised. */
  private async refreshSession(): Promise<boolean> {
    if (this.refreshInFlight) return this.refreshInFlight;
    this.refreshInFlight = (async () => {
      if (!this.authClient) return false;
      const refresh = await this.keychain.getSecret("blurt", "refresh-token");
      if (!refresh) return false;
      const accessBefore = this.accessToken;
      try {
        await this.persistTokens(await this.authClient.refresh(refresh), accessBefore);
        return true;
      } catch {
        // Another window may have rotated the token; retry once with the latest.
        const latest = await this.keychain.getSecret("blurt", "refresh-token");
        if (latest && latest !== refresh) {
          try {
            await this.persistTokens(await this.authClient.refresh(latest), accessBefore);
            return true;
          } catch {
            // fall through to sign-out
          }
        }
        return false;
      }
    })();
    try {
      return await this.refreshInFlight;
    } finally {
      this.refreshInFlight = null;
    }
  }

  private sendWithToken(url: string, init: RequestInit | undefined, token: string | null): Promise<Response> {
    const headers = {
      ...((init?.headers as Record<string, string> | undefined) ?? {}),
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    };
    return fetch(url, { ...init, headers });
  }

  /** A 401 means the short-lived access token expired: refresh it once and retry. */
  private async authenticatedFetch(url: string, init?: RequestInit): Promise<Response> {
    let res = await this.sendWithToken(url, init, this.accessToken);
    if (res.status !== 401) return res;
    if (!(await this.refreshSession())) {
      await this.handleUnauthorized();
      return res;
    }
    res = await this.sendWithToken(url, init, this.accessToken);
    if (res.status === 401) await this.handleUnauthorized();
    return res;
  }

  private migrate(): void {
    if (this.backend.getSchemaVersion() < 1) {
      this.backend.setSchemaVersion(1);
    }
  }

  private setAuthState(state: AuthState): void {
    this.authState = state;
    for (const listener of this.listeners) listener(state);
  }

  private async handleUnauthorized(): Promise<void> {
    await this.clearStoredSession();
    await this.clearLocalData();
    this.accessToken = null;
    this.currentUser = null;
    this.setAuthState("signed-out");
  }

  getAuthState(): AuthState {
    return this.authState;
  }

  onAuthStateChange(listener: (state: AuthState) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private async clearLocalData(): Promise<void> {
    this.thoughts = [];
    this.outbox = [];
    this.lastSeq = 0;
    this.backend.clear();
    await this.keychain.setSecret("blurt", "last-seq", "");
  }

  async register(email: string, password: string): Promise<User> {
    if (this.authClient) {
      const tokens = await this.authClient.register(email, password);
      const isDifferentUser = this.currentUser !== null && this.currentUser.id !== tokens.user.id;
      if (isDifferentUser) await this.clearLocalData();
      await this.persistTokens(tokens);
      this.setAuthState("signed-in");
      this.outbox = this.backend.loadOutbox();
      void this.flushOutbox();
      return tokens.user;
    }
    const normalized = email.trim().toLowerCase();
    if (this.users.has(normalized)) throw new Error("account exists");
    const user = { id: crypto.randomUUID(), email: normalized, password };
    this.users.set(normalized, user);
    this.currentUser = { id: user.id, email: user.email };
    this.setAuthState("signed-in");
    return this.currentUser;
  }

  async login(email: string, password: string): Promise<User> {
    if (this.authClient) {
      const tokens = await this.authClient.login(email, password);
      const isDifferentUser = this.currentUser !== null && this.currentUser.id !== tokens.user.id;
      if (isDifferentUser) await this.clearLocalData();
      await this.persistTokens(tokens);
      this.setAuthState("signed-in");
      this.outbox = this.backend.loadOutbox();
      void this.flushOutbox();
      return tokens.user;
    }
    const normalized = email.trim().toLowerCase();
    const user = this.users.get(normalized);
    if (!user || user.password !== password) throw new Error("invalid credentials");
    this.currentUser = { id: user.id, email: user.email };
    this.setAuthState("signed-in");
    return this.currentUser;
  }

  async logout(): Promise<void> {
    if (this.authClient) {
      const refresh = await this.keychain.getSecret("blurt", "refresh-token");
      if (refresh) await this.authClient.logout(refresh);
      await this.keychain.setSecret("blurt", "refresh-token", "");
      await this.keychain.setSecret("blurt", "access-token", "");
      await this.keychain.setSecret("blurt", "user", "");
      await this.clearLocalData();
      this.accessToken = null;
      this.currentUser = null;
      this.setAuthState("signed-out");
      return;
    }
    this.currentUser = null;
    this.setAuthState("signed-out");
  }

  async listThoughts(options?: { cursor?: string; limit?: number }): Promise<ListResult> {
    const limit = options?.limit ?? 50;
    const sorted = [...this.thoughts].sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id),
    );
    const start = options?.cursor ? sorted.findIndex((t) => t.id === options.cursor) + 1 : 0;
    const page = sorted.slice(start, start + limit);
    const result: ListResult = { items: page };
    if (start + limit < sorted.length) {
      const last = page[page.length - 1]?.id;
      if (last) result.nextCursor = last;
    }
    return result;
  }

  async saveThought(text: string, idempotencyKey: string): Promise<Thought> {
    if (!text || text.length === 0 || text.length > 10000) {
      throw new Error("invalid thought text");
    }
    const existing = this.thoughts.find((t) => t.idempotencyKey === idempotencyKey);
    if (existing) return existing;
    if (!this.accessToken && this.authClient) {
      await this.init();
    } else if (this.accessToken && this.authClient) {
      const access = await this.keychain.getSecret("blurt", "access-token");
      if (!access) {
        this.accessToken = null;
        this.currentUser = null;
        this.setAuthState("signed-out");
      } else if (access !== this.accessToken) {
        this.accessToken = access;
        const userRaw = await this.keychain.getSecret("blurt", "user");
        this.currentUser = userRaw ? (JSON.parse(userRaw) as User) : null;
      }
    }
    const thought: Thought = {
      id: uuidv7(),
      text,
      createdAt: new Date().toISOString(),
      idempotencyKey,
      savedLocally: true,
    };
    const online = typeof navigator === "undefined" || navigator.onLine !== false;
    if (this.accessToken && this.baseUrl && online) {
      try {
        const res = await this.authenticatedFetch(`${this.baseUrl}/api/v1/thoughts`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ id: thought.id, text: thought.text, createdAt: thought.createdAt }),
        });
        if (res.ok) {
          thought.savedLocally = false;
        } else {
          this.enqueue(thought);
        }
      } catch {
        this.enqueue(thought);
      }
    } else {
      this.enqueue(thought);
    }
    this.thoughts.unshift(thought);
    if (thought.savedLocally) {
      this.backend.saveThought(thought);
    } else {
      this.backend.deleteThought(thought.id);
    }
    this.backend.saveOutbox(this.outbox);
    return thought;
  }

  async deleteThought(id: string): Promise<void> {
    if (this.accessToken && this.authClient) {
      const access = await this.keychain.getSecret("blurt", "access-token");
      if (!access) {
        this.accessToken = null;
        this.currentUser = null;
        this.setAuthState("signed-out");
      } else {
        this.accessToken = access;
      }
    }
    if (this.accessToken && this.baseUrl) {
      const res = await this.authenticatedFetch(`${this.baseUrl}/api/v1/thoughts/${id}`, {
        method: "DELETE",
      });
      if (res.status === 401) return;
    }
    this.thoughts = this.thoughts.filter((t) => t.id !== id);
    this.backend.deleteThought(id);
  }

  async searchThoughts(query: string): Promise<Thought[]> {
    // In-memory thoughts are authoritative: a thought that synced successfully is
    // no longer in the local backend or outbox until the app reloads.
    const candidates = [
      ...this.thoughts,
      ...this.backend.searchThoughts(query, 50),
      ...this.outbox.map((item) => item.thought),
    ];
    candidates.sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id));
    return searchThoughtsHelper(candidates, query, 50);
  }

  async sync(): Promise<void> {
    if (!this.accessToken || !this.baseUrl) return;
    const res = await this.authenticatedFetch(`${this.baseUrl}/api/v1/sync/changes?since=${this.lastSeq}`);
    if (res.status === 410) {
      this.thoughts = [];
      for (const t of this.backend.loadThoughts()) this.backend.deleteThought(t.id);
      await this.downloadSnapshot();
      return;
    }
    if (!res.ok) return;
    const data = (await res.json()) as { changes: Array<{ seq: number; type: string; thoughtId: string; createdAt: string }>; seq: number };
    for (const change of data.changes) await this.applyChange(change);
    this.lastSeq = data.seq;
    await this.keychain.setSecret("blurt", "last-seq", String(this.lastSeq));
  }

  private async applyChange(change: { seq: number; type: string; thoughtId: string; createdAt: string }): Promise<void> {
    if (change.type === "thought.created") {
      if (!this.thoughts.find((t) => t.id === change.thoughtId)) {
        try {
          const res = await this.authenticatedFetch(`${this.baseUrl}/api/v1/thoughts/${change.thoughtId}`);
          if (res.ok) {
            const thought = (await res.json()) as Thought;
            this.thoughts.unshift(thought);
            this.backend.saveThought(thought);
          }
        } catch {
          // ignore
        }
      }
    } else if (change.type === "thought.deleted") {
      this.thoughts = this.thoughts.filter((t) => t.id !== change.thoughtId);
      this.backend.deleteThought(change.thoughtId);
    }
    if (change.seq > this.lastSeq) this.lastSeq = change.seq;
  }

  subscribeToChanges(handler?: (change: { seq: number; type: string; thoughtId: string; createdAt: string }) => void): () => void {
    if (!this.accessToken || !this.baseUrl || typeof fetch === "undefined") {
      return () => {};
    }
    const controller = new AbortController();
    void (async () => {
      try {
        const res = await this.authenticatedFetch(`${this.baseUrl}/api/v1/sync/events`, {
          signal: controller.signal,
        });
        if (res.status === 401) return;
        if (!res.body) return;
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const frames = buffer.split("\\n\\n");
          buffer = frames.pop() ?? "";
          for (const frame of frames) {
            const dataLine = frame.split("\\n").find((l) => l.startsWith("data:"));
            if (!dataLine) continue;
            try {
              const change = JSON.parse(dataLine.slice(5).trim()) as {
                seq: number;
                type: string;
                thoughtId: string;
                createdAt: string;
              };
              void this.applyChange(change);
              handler?.(change);
            } catch {
              // ignore malformed frame
            }
          }
        }
      } catch {
        // ignore; connection closed
      }
    })();
    return () => controller.abort();
  }

  reloadFromBackend(): void {
    this.backend.reload?.();
    const fromBackend = this.backend.loadThoughts();
    const pendingIds = new Set(this.outbox.map((o) => o.id));
    const syncedInMemory = this.thoughts.filter(
      (t) => !t.savedLocally && !pendingIds.has(t.id) && !fromBackend.some((b) => b.id === t.id),
    );
    this.thoughts = [...syncedInMemory, ...fromBackend].sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id),
    );
    this.outbox = this.backend.loadOutbox();
  }

  ingestThought(thought: Thought): void {
    if (this.thoughts.some((t) => t.id === thought.id)) return;
    this.thoughts = [thought, ...this.thoughts].sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id),
    );
  }

  getPendingCount(): number {
    return this.outbox.length;
  }

  getAccount(): { id: string; email: string } | null {
    return this.currentUser;
  }

  private isSessionAuthError(err: unknown): boolean {
    return err instanceof AuthClientError && err.status === 401;
  }

  private mapSessions(sessions: SessionInfo[]): SessionInfo[] {
    return sessions.map((s) => ({ ...s, lastUsedAt: s.lastUsedAt ?? s.createdAt }));
  }

  async listSessions(): Promise<SessionInfo[]> {
    if (!this.authClient || !this.accessToken) return [];
    try {
      return this.mapSessions(await this.authClient.listSessions(this.accessToken));
    } catch (err) {
      if (!this.isSessionAuthError(err) || !(await this.refreshSession()) || !this.accessToken) throw err;
      return this.mapSessions(await this.authClient.listSessions(this.accessToken));
    }
  }

  async revokeSession(id: string): Promise<void> {
    if (!this.authClient || !this.accessToken) return;
    try {
      await this.authClient.revokeSession(this.accessToken, id);
    } catch (err) {
      if (!this.isSessionAuthError(err) || !(await this.refreshSession()) || !this.accessToken) throw err;
      await this.authClient.revokeSession(this.accessToken, id);
    }
  }

  async requestPasswordReset(email: string): Promise<void> {
    if (!this.authClient) return;
    await this.authClient.requestPasswordReset(email);
  }

  async confirmPasswordReset(email: string, code: string, password: string): Promise<void> {
    if (!this.authClient) return;
    await this.authClient.confirmPasswordReset(email, code, password);
  }

  private enqueue(thought: Thought): void {
    if (!this.outbox.find((o) => o.id === thought.id)) {
      this.outbox.push({ id: thought.id, thought });
    }
  }

  async flushOutbox(): Promise<void> {
    if (this.authClient) {
      const access = await this.keychain.getSecret("blurt", "access-token");
      const userRaw = await this.keychain.getSecret("blurt", "user");
      if (!access || !userRaw) {
        if (this.accessToken || this.currentUser) {
          this.accessToken = null;
          this.currentUser = null;
          this.setAuthState("signed-out");
        }
      } else if (access !== this.accessToken) {
        try {
          this.accessToken = access;
          this.currentUser = JSON.parse(userRaw) as User;
          this.setAuthState("signed-in");
        } catch {
          this.accessToken = null;
          this.currentUser = null;
          this.setAuthState("signed-out");
        }
      } else if (!this.currentUser) {
        try {
          this.currentUser = JSON.parse(userRaw) as User;
        } catch {
          this.currentUser = null;
        }
      }
    }
    if (!this.accessToken || !this.baseUrl) return;
    this.outbox = this.backend.loadOutbox();
    const remaining: OutboxItem[] = [];
    let uploaded = false;
    for (const item of this.outbox) {
      try {
        const res = await this.authenticatedFetch(`${this.baseUrl}/api/v1/thoughts`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            id: item.thought.id,
            text: item.thought.text,
            createdAt: item.thought.createdAt,
          }),
        });
        if (res.ok) {
          const existing = this.thoughts.find((t) => t.id === item.thought.id);
          if (existing) {
            existing.savedLocally = false;
          } else {
            this.thoughts.unshift({ ...item.thought, savedLocally: false });
          }
          this.backend.deleteThought(item.thought.id);
          uploaded = true;
        } else if (res.status === 401) {
          this.outbox = [];
          this.backend.saveOutbox(this.outbox);
          if (uploaded) this.onThoughtsChange?.();
          return;
        } else {
          remaining.push(item);
        }
      } catch {
        remaining.push(item);
      }
    }
    this.outbox = remaining;
    this.backend.saveOutbox(this.outbox);
    if (uploaded) this.onThoughtsChange?.();
  }

  async downloadSnapshot(onProgress?: (done: number) => void): Promise<void> {
    if (!this.accessToken || !this.baseUrl) return;
    const collected: Thought[] = [];
    let cursor: string | undefined;
    let done = 0;
    do {
      const url = new URL(`${this.baseUrl}/api/v1/thoughts`);
      url.searchParams.set("limit", "50");
      if (cursor) url.searchParams.set("cursor", cursor);
      const res = await this.authenticatedFetch(url.toString());
      if (res.status === 401) return;
      if (!res.ok) throw new Error(`snapshot failed (${res.status})`);
      const data = (await res.json()) as { items: Thought[]; nextCursor?: string; seq?: number };
      collected.push(...data.items);
      done += data.items.length;
      onProgress?.(done);
      if (typeof data.seq === "number") this.lastSeq = data.seq;
      cursor = data.nextCursor;
    } while (cursor);
    this.thoughts = collected;
    for (const t of collected) this.backend.saveThought(t);
    await this.keychain.setSecret("blurt", "last-seq", String(this.lastSeq));
  }

  async exportAll(format: ExportFormat): Promise<string> {
    const all = [...this.thoughts];
    const seen = new Set(all.map((t) => t.id));
    for (const item of this.outbox) {
      if (!seen.has(item.thought.id)) {
        seen.add(item.thought.id);
        all.push(item.thought);
      }
    }
    if (format === "json") {
      return JSON.stringify(
        all.map((t) => ({ id: t.id, text: t.text, createdAt: t.createdAt, receivedAt: t.receivedAt })),
        null,
        2,
      );
    }
    const separator = format === "markdown" ? "\n\n" : "\n";
    return formatThoughtsChronologically(all, separator);
  }

  async deleteAccount(password: string): Promise<void> {
    if (!this.currentUser) throw new Error("not signed in");
    const localUser = this.users.get(this.currentUser.email);
    const localPasswordOk = !!localUser && localUser.password === password;
    if (this.authClient && this.accessToken) {
      // server re-authenticates with the current password via Argon2id and cascades
      await this.authClient.deleteAccount(this.accessToken, password);
    } else if (!localPasswordOk) {
      throw new Error("invalid credentials");
    }
    // wipe local state back to signed-out
    this.users.clear();
    this.thoughts = [];
    this.outbox = [];
    this.currentUser = null;
    this.accessToken = null;
    this.lastSeq = 0;
    this.setAuthState("signed-out");
    // wipe local backend storage (thoughts + outbox)
    this.backend.clear();
    // clear stored secrets
    await this.keychain.setSecret("blurt", "refresh-token", "");
    await this.keychain.setSecret("blurt", "access-token", "");
    await this.keychain.setSecret("blurt", "user", "");
    await this.keychain.setSecret("blurt", "last-seq", "");
  }
}

function uuidv7(): string {
  const now = Date.now();
  const bytes = new Uint8Array(16);
  bytes[0] = (now / 2 ** 40) & 0xff;
  bytes[1] = (now / 2 ** 32) & 0xff;
  bytes[2] = (now / 2 ** 24) & 0xff;
  bytes[3] = (now / 2 ** 16) & 0xff;
  bytes[4] = (now / 2 ** 8) & 0xff;
  bytes[5] = now & 0xff;
  crypto.getRandomValues(bytes.subarray(6));
  bytes[6] = ((bytes[6] ?? 0) & 0x0f) | 0x70;
  bytes[8] = ((bytes[8] ?? 0) & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}
