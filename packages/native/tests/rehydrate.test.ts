import { describe, it, expect } from "vitest";
import type { AuthClient, AuthTokens } from "../src/auth.js";
import { InMemoryKeychain } from "../src/storage.js";
import { LocalBlurtStore } from "../src/store.js";
import { InMemoryStorageBackend } from "../src/storage.js";

describe("rehydration", () => {
  it("signs in using a seeded refresh token and writes the rotated token back", async () => {
    const keychain = new InMemoryKeychain();
    await keychain.setSecret("blurt", "refresh-token", "old-refresh");
    const seen: string[] = [];
    const client: AuthClient = {
      register: async () => ({ accessToken: "a", refreshToken: "r", user: { id: "1", email: "a@b.com" } }),
      login: async () => ({ accessToken: "a", refreshToken: "r", user: { id: "1", email: "a@b.com" } }),
      refresh: async (token: string): Promise<AuthTokens> => {
        seen.push(token);
        return { accessToken: "new-access", refreshToken: "new-refresh", user: { id: "1", email: "a@b.com" } };
      },
      logout: async () => {},
      listSessions: async () => [],
      revokeSession: async () => {},
      deleteAccount: async () => {},
      requestPasswordReset: async () => {},
      confirmPasswordReset: async () => {},
    };
    const store = new LocalBlurtStore(new InMemoryStorageBackend(), { authClient: client, keychain });
    await store.init();
    expect(store.getAuthState()).toBe("signed-in");
    expect(await keychain.getSecret("blurt", "refresh-token")).toBe("new-refresh");
    expect(seen).toEqual(["old-refresh"]);
  });
});
