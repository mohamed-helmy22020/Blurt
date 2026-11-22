import { describe, it, expect } from "vitest";
import { mkdtempSync } from "node:fs";
import { readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { EncryptedSqliteBackend, InMemoryKeychain } from "../src/encrypted-sqlite.js";

describe("encrypted sqlite backend", () => {
  it("creates schema version 1", () => {
    const dir = mkdtempSync(join(tmpdir(), "blurt-mig-"));
    const dbPath = join(dir, "mig.db");
    const backend = new EncryptedSqliteBackend({ dbPath, keychain: new InMemoryKeychain() });
    expect(backend.getSchemaVersion()).toBe(1);
  });

  it("rejects future schema versions", () => {
    const dir = mkdtempSync(join(tmpdir(), "blurt-future-"));
    const dbPath = join(dir, "future.db");
    const db = new DatabaseSync(dbPath);
    db.exec("CREATE TABLE thoughts (id TEXT PRIMARY KEY, created_at TEXT NOT NULL, payload TEXT NOT NULL)");
    db.exec("PRAGMA user_version = 2");
    db.close();
    expect(
      () => new EncryptedSqliteBackend({ dbPath, keychain: new InMemoryKeychain() }),
    ).toThrow(/Unsupported schema version/);
  });

  it("does not store plaintext thought text in the db file", () => {
    const dir = mkdtempSync(join(tmpdir(), "blurt-plain-"));
    const dbPath = join(dir, "plain.db");
    const backend = new EncryptedSqliteBackend({ dbPath, keychain: new InMemoryKeychain() });
    backend.saveThought({
      id: "1",
      text: "super secret thought text",
      createdAt: new Date().toISOString(),
    });
    const raw = readFileSync(dbPath);
    expect(raw.includes(Buffer.from("super secret thought text"))).toBe(false);
  });
});
