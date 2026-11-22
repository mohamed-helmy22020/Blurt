import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import type { Thought } from "@blurt/core";
import type { Keychain, StorageBackend } from "./storage.js";
import { InMemoryKeychain } from "./storage.js";

export { InMemoryKeychain };

export class FileKeychain implements Keychain {
  constructor(private readonly filePath: string) {}
  async getSecret(): Promise<string | null> {
    if (!existsSync(this.filePath)) return null;
    return readFileSync(this.filePath, "utf8");
  }
  async setSecret(_service: string, _account: string, value: string): Promise<void> {
    mkdirSync(dirname(this.filePath), { recursive: true });
    writeFileSync(this.filePath, value, { mode: 0o600 });
  }
}

export interface EncryptedSqliteBackendOptions {
  dbPath: string;
  key: Buffer;
}

export interface EncryptedSqliteBackendCreateOptions {
  dbPath: string;
  keychain: Keychain;
  service?: string;
  account?: string;
}

export class EncryptedSqliteBackend implements StorageBackend {
  private readonly db: DatabaseSync;
  private readonly key: Buffer;
  private version = 0;

  constructor(options: EncryptedSqliteBackendOptions) {
    this.key = options.key;
    mkdirSync(dirname(options.dbPath), { recursive: true });
    this.db = new DatabaseSync(options.dbPath);
    this.migrate();
  }

  static async create(options: EncryptedSqliteBackendCreateOptions): Promise<EncryptedSqliteBackend> {
    const service = options.service ?? "blurt";
    const account = options.account ?? "db-key";
    let secret = await options.keychain.getSecret(service, account);
    if (!secret) {
      secret = randomBytes(32).toString("base64");
      await options.keychain.setSecret(service, account, secret);
    }
    return new EncryptedSqliteBackend({ dbPath: options.dbPath, key: Buffer.from(secret, "base64") });
  }

  private migrate(): void {
    const row = this.db.prepare("PRAGMA user_version").get() as { user_version: number };
    let current = row.user_version;
    if (current === 0) {
      this.db.exec(
        "CREATE TABLE IF NOT EXISTS thoughts (id TEXT PRIMARY KEY, created_at TEXT NOT NULL, payload TEXT NOT NULL)",
      );
      this.db.exec("PRAGMA user_version = 1");
      current = 1;
    }
    if (current === 1) {
      this.db.exec(
        "CREATE TABLE IF NOT EXISTS outbox (id TEXT PRIMARY KEY, payload TEXT NOT NULL)",
      );
      this.db.exec("PRAGMA user_version = 2");
      current = 2;
    }
    if (current === 2) {
      this.version = 2;
    } else {
      throw new Error(`Unsupported schema version: ${current}`);
    }
  }

  getSchemaVersion(): number {
    const row = this.db.prepare("PRAGMA user_version").get() as { user_version: number };
    return row.user_version;
  }

  setSchemaVersion(version: number): void {
    this.db.exec(`PRAGMA user_version = ${version}`);
    this.version = version;
  }

  private encrypt(thought: Thought): string {
    const iv = randomBytes(12);
    const cipher = createCipheriv("aes-256-gcm", this.key, iv);
    const plaintext = Buffer.from(JSON.stringify(thought), "utf8");
    const ct = Buffer.concat([cipher.update(plaintext), cipher.final()]);
    const tag = cipher.getAuthTag();
    return JSON.stringify({
      iv: iv.toString("base64"),
      tag: tag.toString("base64"),
      ct: ct.toString("base64"),
    });
  }

  private decrypt(payload: string): Thought {
    const data = JSON.parse(payload) as { iv: string; tag: string; ct: string };
    const decipher = createDecipheriv("aes-256-gcm", this.key, Buffer.from(data.iv, "base64"));
    decipher.setAuthTag(Buffer.from(data.tag, "base64"));
    const pt = Buffer.concat([
      decipher.update(Buffer.from(data.ct, "base64")),
      decipher.final(),
    ]);
    return JSON.parse(pt.toString("utf8")) as Thought;
  }

  loadThoughts(): Thought[] {
    const rows = this.db
      .prepare("SELECT payload FROM thoughts ORDER BY created_at DESC")
      .all() as Array<{ payload: string }>;
    return rows.map((r) => this.decrypt(r.payload));
  }

  saveThought(thought: Thought): void {
    const payload = this.encrypt(thought);
    this.db
      .prepare(
        "INSERT INTO thoughts (id, created_at, payload) VALUES (?, ?, ?) ON CONFLICT(id) DO UPDATE SET created_at = excluded.created_at, payload = excluded.payload",
      )
      .run(thought.id, thought.createdAt, payload);
  }

  deleteThought(id: string): void {
    this.db.prepare("DELETE FROM thoughts WHERE id = ?").run(id);
  }

  loadOutbox(): import("./storage.js").OutboxItem[] {
    const rows = this.db.prepare("SELECT payload FROM outbox").all() as Array<{ payload: string }>;
    return rows.map((r) => JSON.parse(r.payload) as import("./storage.js").OutboxItem);
  }

  saveOutbox(items: import("./storage.js").OutboxItem[]): void {
    this.db.exec("DELETE FROM outbox");
    const stmt = this.db.prepare("INSERT INTO outbox (id, payload) VALUES (?, ?)");
    for (const item of items) {
      stmt.run(item.id, JSON.stringify(item));
    }
  }

  close(): void {
    this.db.close();
  }
}

export const SqliteStorageBackend = EncryptedSqliteBackend;
