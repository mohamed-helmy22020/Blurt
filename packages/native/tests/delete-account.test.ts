import { describe, it, expect } from "vitest";
import type { AuthClient } from "../src/auth.js";
import { InMemoryKeychain, InMemoryStorageBackend, LocalBlurtStore } from "../src/index.js";

describe("account deletion", () => {
  it("wipes local store and signs out on local-only delete", async () => {
    const backend = new InMemoryStorageBackend();
    const keychain = new InMemoryKeychain();
    const store = new LocalBlurtStore(backend, { keychain });
    await store.register("a@b.com", "password123456");
    await store.saveThought("secret thought", "k1");
    expect(store.getAuthState()).toBe("signed-in");
    await store.deleteAccount("password123456");
    expect(store.getAuthState()).toBe("signed-out");
    const { items } = await store.listThoughts();
    expect(items).toHaveLength(0);
    expect(backend.loadThoughts()).toHaveLength(0);
    expect(backend.loadOutbox()).toHaveLength(0);
  });

  it("requires the correct password before wiping", async () => {
    const store = new LocalBlurtStore(new InMemoryStorageBackend());
    await store.register("a@b.com", "password123456");
    await expect(store.deleteAccount("wrongpassword123")).rejects.toThrow();
    expect(store.getAuthState()).toBe("signed-in");
  });

  it("calls the auth client and wipes local state on server-backed delete", async () => {
    const backend = new InMemoryStorageBackend();
    const keychain = new InMemoryKeychain();
    const deleted: Array<{ accessToken: string; password: string }> = [];
    const client: AuthClient = {
      register: async () => ({ accessToken: "tok", refreshToken: "r", user: { id: "u", email: "a@b.com" } }),
      login: async () => ({ accessToken: "tok", refreshToken: "r", user: { id: "u", email: "a@b.com" } }),
      refresh: async () => ({ accessToken: "tok", refreshToken: "r", user: { id: "u", email: "a@b.com" } }),
      logout: async () => {},
      listSessions: async () => [],
      revokeSession: async () => {},
      deleteAccount: async (accessToken: string, password: string) => {
        deleted.push({ accessToken, password });
      },
      requestPasswordReset: async () => {},
      confirmPasswordReset: async () => {},
    };
    await keychain.setSecret("blurt", "refresh-token", "r");
    const store = new LocalBlurtStore(backend, { authClient: client, keychain, baseUrl: "http://localhost:3000" });
    await store.init();
    expect(store.getAuthState()).toBe("signed-in");
    await store.deleteAccount("password123456");
    expect(deleted).toEqual([{ accessToken: "tok", password: "password123456" }]);
    expect(store.getAuthState()).toBe("signed-out");
    expect(backend.loadThoughts()).toHaveLength(0);
    expect(backend.loadOutbox()).toHaveLength(0);
    await expect(keychain.getSecret("blurt", "refresh-token")).resolves.toBe("");
  });
});
