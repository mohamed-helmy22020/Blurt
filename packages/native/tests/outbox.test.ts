import { describe, it, expect, vi } from "vitest";
import type { AuthClient } from "../src/auth.js";
import { InMemoryKeychain, InMemoryStorageBackend, LocalBlurtStore } from "../src/index.js";

describe("offline outbox", () => {
  it("saves locally and queues when offline", async () => {
    const store = new LocalBlurtStore(new InMemoryStorageBackend());
    const thought = await store.saveThought("hi", "k1");
    expect(thought.savedLocally).toBe(true);
    expect(store.getPendingCount()).toBe(1);
    const { items } = await store.listThoughts();
    expect(items).toHaveLength(1);
  });

  it("includes unsynced outbox thoughts in export", async () => {
    const store = new LocalBlurtStore(new InMemoryStorageBackend());
    const thought = await store.saveThought("pending thought", "k1");
    expect(thought.savedLocally).toBe(true);
    const json = await store.exportAll("json");
    const parsed = JSON.parse(json) as Array<{ id: string; text: string; createdAt: string }>;
    expect(parsed.some((t) => t.id === thought.id && t.text === "pending thought")).toBe(true);
    const md = await store.exportAll("markdown");
    expect(md).toContain("pending thought");
  });

  it("includes outbox thoughts in search", async () => {
    const store = new LocalBlurtStore(new InMemoryStorageBackend());
    await store.saveThought("pending thought", "k1");
    const res = await store.searchThoughts("pending");
    expect(res).toHaveLength(1);
  });

  it("is idempotent on repeated idempotency key", async () => {
    const store = new LocalBlurtStore(new InMemoryStorageBackend());
    const a = await store.saveThought("hi", "k1");
    const b = await store.saveThought("hi", "k1");
    expect(a.id).toBe(b.id);
    expect(store.getPendingCount()).toBe(1);
  });

  it("replays queued create on reconnect and dedupes", async () => {
    const backend = new InMemoryStorageBackend();
    const offlineStore = new LocalBlurtStore(backend);
    const thought = await offlineStore.saveThought("hi", "k1");
    expect(thought.savedLocally).toBe(true);
    expect(offlineStore.getPendingCount()).toBe(1);

    const keychain = new InMemoryKeychain();
    await keychain.setSecret("blurt", "refresh-token", "old-refresh");
    const client: AuthClient = {
      register: async () => ({ accessToken: "tok", refreshToken: "r", user: { id: "u", email: "a@b.com" } }),
      login: async () => ({ accessToken: "tok", refreshToken: "r", user: { id: "u", email: "a@b.com" } }),
      refresh: async () => ({ accessToken: "tok", refreshToken: "new", user: { id: "u", email: "a@b.com" } }),
      logout: async () => {},
      listSessions: async () => [],
      revokeSession: async () => {},
      deleteAccount: async () => {},
      requestPasswordReset: async () => {},
      confirmPasswordReset: async () => {},
    };

    const store = new LocalBlurtStore(backend, {
      authClient: client,
      keychain,
      baseUrl: "http://localhost:3000",
    });
    await store.init();

    const posted: string[] = [];
    const originalFetch = globalThis.fetch;
    globalThis.fetch = vi.fn(async (_url: unknown, init: { body: string }) => {
      const body = JSON.parse(init.body);
      posted.push(body.id);
      return new Response(
        JSON.stringify({ id: body.id, text: body.text, createdAt: body.createdAt, userId: "u", receivedAt: new Date().toISOString() }),
        { status: 201, headers: { "content-type": "application/json" } },
      );
    }) as unknown as typeof fetch;

    try {
      await store.flushOutbox();
      expect(store.getPendingCount()).toBe(0);
      const { items } = await store.listThoughts();
      const flushed = items.find((item) => item.id === thought.id);
      expect(flushed?.savedLocally).toBe(false);
      expect(backend.loadThoughts().find((item) => item.id === thought.id)).toBeUndefined();
      expect(posted).toEqual([thought.id]);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});
