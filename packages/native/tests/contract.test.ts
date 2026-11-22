import { beforeEach } from "vitest";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { contractTests } from "@blurt/core/contract";
import { EncryptedSqliteBackend, InMemoryKeychain } from "../src/encrypted-sqlite.js";
import { LocalBlurtStore } from "../src/store.js";

const dir = mkdtempSync(join(tmpdir(), "blurt-contract-"));
const keychain = new InMemoryKeychain();
let dbPath: string;
let testNumber = 0;

// Each test gets its own DB file; a second store inside the persistence test
// reuses that same file to simulate an application restart.
beforeEach(() => {
  dbPath = join(dir, `contract-${testNumber++}.db`);
});

contractTests(
  async () => new LocalBlurtStore(await EncryptedSqliteBackend.create({ dbPath, keychain })),
  "local adapter",
  { persistent: true },
);
