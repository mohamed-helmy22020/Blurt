import { searchThoughts as searchThoughtsHelper } from "@blurt/core";

export interface OutboxItem {
  id: string;
  thought: import("@blurt/core").Thought;
}

export interface StorageBackend {
  getSchemaVersion(): number;
  setSchemaVersion(version: number): void;
  loadThoughts(): import("@blurt/core").Thought[];
  saveThought(thought: import("@blurt/core").Thought): void;
  deleteThought(id: string): void;
  loadOutbox(): OutboxItem[];
  saveOutbox(items: OutboxItem[]): void;
  searchThoughts(query: string, limit?: number): import("@blurt/core").Thought[];
  clear(): void;
  reload?(): void;
}

export interface Keychain {
  getSecret(service: string, account: string): Promise<string | null>;
  setSecret(service: string, account: string, value: string): Promise<void>;
}

export class InMemoryKeychain implements Keychain {
  private secrets = new Map<string, string>();
  private key(service: string, account: string): string {
    return `${service}\u0000${account}`;
  }
  async getSecret(service: string, account: string): Promise<string | null> {
    return this.secrets.get(this.key(service, account)) ?? null;
  }
  async setSecret(service: string, account: string, value: string): Promise<void> {
    this.secrets.set(this.key(service, account), value);
  }
}

export class InMemoryStorageBackend implements StorageBackend {
  private version = 0;
  private thoughts: import("@blurt/core").Thought[] = [];
  private outbox: OutboxItem[] = [];

  getSchemaVersion(): number {
    return this.version;
  }
  setSchemaVersion(version: number): void {
    this.version = version;
  }
  loadThoughts(): import("@blurt/core").Thought[] {
    return [...this.thoughts];
  }
  saveThought(thought: import("@blurt/core").Thought): void {
    const idx = this.thoughts.findIndex((t) => t.id === thought.id);
    if (idx >= 0) this.thoughts[idx] = thought;
    else this.thoughts.push(thought);
  }
  deleteThought(id: string): void {
    this.thoughts = this.thoughts.filter((t) => t.id !== id);
  }
  loadOutbox(): OutboxItem[] {
    return [...this.outbox];
  }
  saveOutbox(items: OutboxItem[]): void {
    this.outbox = [...items];
  }
  clear(): void {
    this.thoughts = [];
    this.outbox = [];
  }
  searchThoughts(query: string, limit = 50): import("@blurt/core").Thought[] {
    return searchThoughtsHelper(this.thoughts, query, limit);
  }
  reload(): void {
    // in-memory backend has no external source
  }
}

export class LocalStorageBackend implements StorageBackend {
  private readonly storageKey: string;
  private readonly outboxKey: string;
  private version = 0;
  private thoughts: import("@blurt/core").Thought[] = [];
  private outbox: OutboxItem[] = [];

  constructor(storageKey = "blurt.thoughts") {
    this.storageKey = storageKey;
    this.outboxKey = `${storageKey}.outbox`;
    if (typeof localStorage !== "undefined") {
      try {
        const raw = localStorage.getItem(this.storageKey);
        if (raw) {
          const parsed = JSON.parse(raw) as {
            version: number;
            thoughts: import("@blurt/core").Thought[];
          };
          this.version = parsed.version ?? 0;
          this.thoughts = parsed.thoughts ?? [];
        }
        const rawOutbox = localStorage.getItem(this.outboxKey);
        if (rawOutbox) {
          this.outbox = JSON.parse(rawOutbox) as OutboxItem[];
        }
      } catch {
        // ignore
      }
    }
    if (this.version < 1) {
      this.version = 1;
      this.persist();
    }
  }

  private persist(): void {
    if (typeof localStorage === "undefined") return;
    try {
      localStorage.setItem(
        this.storageKey,
        JSON.stringify({ version: this.version, thoughts: this.thoughts }),
      );
      localStorage.setItem(this.outboxKey, JSON.stringify(this.outbox));
    } catch {
      // ignore
    }
  }

  getSchemaVersion(): number {
    return this.version;
  }
  setSchemaVersion(version: number): void {
    this.version = version;
    this.persist();
  }
  loadThoughts(): import("@blurt/core").Thought[] {
    return [...this.thoughts];
  }
  saveThought(thought: import("@blurt/core").Thought): void {
    const idx = this.thoughts.findIndex((t) => t.id === thought.id);
    if (idx >= 0) this.thoughts[idx] = thought;
    else this.thoughts.push(thought);
    this.persist();
  }
  deleteThought(id: string): void {
    this.thoughts = this.thoughts.filter((t) => t.id !== id);
    this.persist();
  }
  loadOutbox(): OutboxItem[] {
    return [...this.outbox];
  }
  saveOutbox(items: OutboxItem[]): void {
    this.outbox = [...items];
    this.persist();
  }
  clear(): void {
    this.thoughts = [];
    this.outbox = [];
    if (typeof localStorage === "undefined") return;
    try {
      localStorage.removeItem(this.storageKey);
      localStorage.removeItem(this.outboxKey);
    } catch {
      // ignore
    }
  }
  reload(): void {
    if (typeof localStorage === "undefined") return;
    try {
      const raw = localStorage.getItem(this.storageKey);
      if (raw) {
        const parsed = JSON.parse(raw) as {
          version: number;
          thoughts: import("@blurt/core").Thought[];
        };
        this.version = parsed.version ?? this.version;
        this.thoughts = parsed.thoughts ?? [];
      } else {
        this.thoughts = [];
      }
      const rawOutbox = localStorage.getItem(this.outboxKey);
      this.outbox = rawOutbox ? (JSON.parse(rawOutbox) as OutboxItem[]) : [];
    } catch {
      // ignore
    }
  }
  searchThoughts(query: string, limit = 50): import("@blurt/core").Thought[] {
    return searchThoughtsHelper(this.thoughts, query, limit);
  }
}
