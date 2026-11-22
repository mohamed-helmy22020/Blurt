import { describe, it, expect } from "vitest";
import { mkdtempSync } from "node:fs";
import { readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { EncryptedSqliteBackend, InMemoryKeychain } from "../src/encrypted-sqlite.js";

describe("encrypted sqlite backend", () => {
  it("creates schema version 1", async () => {
    const dir = mkdtempSync(join(tmpdir(), "blurt-mig-"));
    const dbPath = join(dir, "mig.db");
    const backend = await EncryptedSqliteBackend.create({ dbPath, keychain: new InMemoryKeychain() });
    expect(backend.getSchemaVersion()).toBe(1);
  });

  it("rejects future schema versions", async () => {
    const dir = mkdtempSync(join(tmpdir(), "blurt-future-"));
    const dbPath = join(dir, "future.db");
    const db = new DatabaseSync(dbPath);
    db.exec("CREATE TABLE thoughts (id TEXT PRIMARY KEY, created_at TEXT NOT NULL, payload TEXT NOT NULL)");
    db.exec("PRAGMA user_version = 2");
    db.close();
    await expect(
      EncryptedSqliteBackend.create({ dbPath, keychain: new InMemoryKeychain() }),
    ).rejects.toThrow(/Unsupported schema version/);
  });

  it("does not store plaintext thought text in the db file", async () => {
    const dir = mkdtempSync(join(tmpdir(), "blurt-plain-"));
    const dbPath = join(dir, "plain.db");
    const backend = await EncryptedSqliteBackend.create({ dbPath, keychain: new InMemoryKeychain() });
    backend.saveThought({
      id: "1",
      text: "super secret thought text",
      createdAt: new Date().toISOString(),
    });
    const raw = readFileSync(dbPath);
    expect(raw.includes(Buffer.from("super secret thought text"))).toBe(false);
  });
});
