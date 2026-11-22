import type { AuthState, BlurtStore, ExportFormat, ListResult, Thought, User } from "@blurt/core";
import { InMemoryKeychain, InMemoryStorageBackend, type Keychain, type OutboxItem, type StorageBackend } from "./storage.js";
import type { AuthClient } from "./auth.js";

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
  private baseUrl: string | undefined;

  constructor(
    backend: StorageBackend = new InMemoryStorageBackend(),
    options?: { authClient?: AuthClient; keychain?: Keychain; baseUrl?: string },
  ) {
    this.backend = backend;
    this.authClient = options?.authClient;
    this.keychain = options?.keychain ?? new InMemoryKeychain();
    this.baseUrl = options?.baseUrl;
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
    const refresh = await this.keychain.getSecret("blurt", "refresh-token");
    if (!refresh) return;
    try {
      const tokens = await this.authClient.refresh(refresh);
      await this.keychain.setSecret("blurt", "refresh-token", tokens.refreshToken);
      this.accessToken = tokens.accessToken;
      this.currentUser = tokens.user;
      this.setAuthState("signed-in");
    } catch {
      await this.keychain.setSecret("blurt", "refresh-token", "");
      this.setAuthState("signed-out");
    }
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

  getAuthState(): AuthState {
    return this.authState;
  }

  onAuthStateChange(listener: (state: AuthState) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  async register(email: string, password: string): Promise<User> {
    if (this.authClient) {
      const tokens = await this.authClient.register(email, password);
      await this.keychain.setSecret("blurt", "refresh-token", tokens.refreshToken);
      this.accessToken = tokens.accessToken;
      this.currentUser = tokens.user;
      this.setAuthState("signed-in");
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
      await this.keychain.setSecret("blurt", "refresh-token", tokens.refreshToken);
      this.accessToken = tokens.accessToken;
      this.currentUser = tokens.user;
      this.setAuthState("signed-in");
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
        const res = await fetch(`${this.baseUrl}/api/v1/thoughts`, {
          method: "POST",
          headers: {
            "content-type": "application/json",
            authorization: `Bearer ${this.accessToken}`,
          },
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
    this.backend.saveThought(thought);
    this.backend.saveOutbox(this.outbox);
    return thought;
  }

  async deleteThought(id: string): Promise<void> {
    if (this.accessToken && this.baseUrl) {
      await fetch(`${this.baseUrl}/api/v1/thoughts/${id}`, {
        method: "DELETE",
        headers: { authorization: `Bearer ${this.accessToken}` },
      });
    }
    this.thoughts = this.thoughts.filter((t) => t.id !== id);
    this.backend.deleteThought(id);
  }

  async searchThoughts(query: string): Promise<Thought[]> {
    const needle = query.toLowerCase();
    return this.thoughts.filter((t) => t.text.toLowerCase().includes(needle));
  }

  async sync(): Promise<void> {
    // no-op: local store is the source of truth for native clients
  }

  getPendingCount(): number {
    return this.outbox.length;
  }

  private enqueue(thought: Thought): void {
    if (!this.outbox.find((o) => o.id === thought.id)) {
      this.outbox.push({ id: thought.id, thought });
    }
  }

  async flushOutbox(): Promise<void> {
    if (!this.accessToken || !this.baseUrl) return;
    const remaining: OutboxItem[] = [];
    for (const item of this.outbox) {
      try {
        const res = await fetch(`${this.baseUrl}/api/v1/thoughts`, {
          method: "POST",
          headers: {
            "content-type": "application/json",
            authorization: `Bearer ${this.accessToken}`,
          },
          body: JSON.stringify({
            id: item.thought.id,
            text: item.thought.text,
            createdAt: item.thought.createdAt,
          }),
        });
        if (res.ok) {
          const local = this.thoughts.find((t) => t.id === item.thought.id);
          if (local) {
            local.savedLocally = false;
            this.backend.saveThought(local);
          }
        } else {
          remaining.push(item);
        }
      } catch {
        remaining.push(item);
      }
    }
    this.outbox = remaining;
    this.backend.saveOutbox(this.outbox);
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
      const res = await fetch(url.toString(), {
        headers: { authorization: `Bearer ${this.accessToken}` },
      });
      if (!res.ok) throw new Error("snapshot failed");
      const data = (await res.json()) as { items: Thought[]; nextCursor?: string };
      collected.push(...data.items);
      done += data.items.length;
      onProgress?.(done);
      cursor = data.nextCursor;
    } while (cursor);
    this.thoughts = collected;
    for (const t of collected) this.backend.saveThought(t);
  }

  async exportAll(format: ExportFormat): Promise<string> {
    if (format === "json") return JSON.stringify(this.thoughts, null, 2);
    if (format === "markdown") return this.thoughts.map((t) => t.text).join("\n\n");
    return this.thoughts.map((t) => t.text).join("\n");
  }

  async deleteAccount(password: string): Promise<void> {
    if (!this.currentUser) throw new Error("not signed in");
    const user = this.users.get(this.currentUser.email);
    if (!user || user.password !== password) throw new Error("invalid credentials");
    this.users.delete(this.currentUser.email);
    this.thoughts = [];
    // clear backend
    for (const t of this.backend.loadThoughts()) this.backend.deleteThought(t.id);
    this.currentUser = null;
    this.setAuthState("signed-out");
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
