import type { AuthState, ExportFormat, ListResult, Thought, User } from "./types.js";
import { searchThoughts } from "./search.js";
import { formatThoughtsChronologically } from "./export.js";
import type { BlurtStore } from "./store.js";

export class InMemoryBlurtStore implements BlurtStore {
  private thoughts: Thought[] = [];
  private authState: AuthState = "signed-out";
  private users: Map<string, { id: string; email: string; password: string }> = new Map();
  private currentUser: User | null = null;
  private listeners = new Set<(state: AuthState) => void>();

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
    const normalized = email.trim().toLowerCase();
    if (this.users.has(normalized)) throw new Error("account exists");
    const user = { id: crypto.randomUUID(), email: normalized, password };
    this.users.set(normalized, user);
    this.currentUser = { id: user.id, email: user.email };
    this.setAuthState("signed-in");
    return this.currentUser;
  }

  async login(email: string, password: string): Promise<User> {
    const normalized = email.trim().toLowerCase();
    const user = this.users.get(normalized);
    if (!user || user.password !== password) throw new Error("invalid credentials");
    this.currentUser = { id: user.id, email: user.email };
    this.setAuthState("signed-in");
    return this.currentUser;
  }

  async logout(): Promise<void> {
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
    const existing = this.thoughts.find((t) => t.id === idempotencyKey);
    if (existing) return existing;
    const thought: Thought = {
      id: idempotencyKey,
      text,
      createdAt: new Date().toISOString(),
    };
    this.thoughts.unshift(thought);
    return thought;
  }

  async deleteThought(id: string): Promise<void> {
    this.thoughts = this.thoughts.filter((t) => t.id !== id);
  }

  async searchThoughts(query: string): Promise<Thought[]> {
    return searchThoughts(this.thoughts, query, 50);
  }

  async sync(): Promise<void> {
    // no-op for in-memory fake
  }

  getPendingCount(): number {
    return 0;
  }

  async exportAll(format: ExportFormat): Promise<string> {
    if (format === "json") {
      return JSON.stringify(
        this.thoughts.map((t) => ({
          id: t.id,
          text: t.text,
          createdAt: t.createdAt,
          ...(t.receivedAt ? { receivedAt: t.receivedAt } : {}),
        })),
        null,
        2,
      );
    }
    const separator = format === "markdown" ? "\n\n" : "\n";
    return formatThoughtsChronologically(this.thoughts, separator);
  }

  async deleteAccount(password: string): Promise<void> {
    if (!this.currentUser) throw new Error("not signed in");
    const user = this.users.get(this.currentUser.email);
    if (!user || user.password !== password) throw new Error("invalid credentials");
    this.users.delete(this.currentUser.email);
    this.thoughts = [];
    this.currentUser = null;
    this.setAuthState("signed-out");
  }
}
