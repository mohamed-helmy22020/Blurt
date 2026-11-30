import { describe, it, expect, vi } from "vitest";
import type { AuthClient } from "../src/auth.js";
import { InMemoryKeychain, InMemoryStorageBackend, LocalBlurtStore } from "../src/index.js";

const authClient: AuthClient = {
  register: async () => ({ accessToken: "tok", refreshToken: "r", user: { id: "u", email: "a@b.com" } }),
  login: async () => ({ accessToken: "tok", refreshToken: "r", user: { id: "u", email: "a@b.com" } }),
  refresh: async () => ({ accessToken: "tok", refreshToken: "r", user: { id: "u", email: "a@b.com" } }),
  logout: async () => {},
  listSessions: async () => [],
  revokeSession: async () => {},
  deleteAccount: async () => {},
  requestPasswordReset: async () => {},
  confirmPasswordReset: async () => {},
};

describe("search", () => {
  it("finds a synced thought that is not in local storage yet", async () => {
    const originalFetch = globalThis.fetch;
    globalThis.fetch = vi.fn(async () =>
      new Response(JSON.stringify({}), { status: 200, headers: { "content-type": "application/json" } }),
    ) as unknown as typeof fetch;

    try {
      const backend = new InMemoryStorageBackend();
      const keychain = new InMemoryKeychain();
      await keychain.setSecret("blurt", "access-token", "tok");
      await keychain.setSecret("blurt", "user", JSON.stringify({ id: "u", email: "a@b.com" }));
      const store = new LocalBlurtStore(backend, {
        authClient, keychain, baseUrl: "http://localhost:3000",
      });
      await store.init();

      const thought = await store.saveThought("newtest thought", "k1");
      expect(thought.savedLocally).toBe(false);
      expect(backend.loadThoughts().some((t) => t.id === thought.id)).toBe(false);

      const results = await store.searchThoughts("test");
      expect(results.map((t) => t.id)).toContain(thought.id);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it("does not duplicate a thought present in memory and storage", async () => {
    const backend = new InMemoryStorageBackend();
    const store = new LocalBlurtStore(backend);
    const thought = await store.saveThought("offline test", "k1");

    const results = await store.searchThoughts("test");
    expect(results.filter((t) => t.id === thought.id)).toHaveLength(1);
  });
});
