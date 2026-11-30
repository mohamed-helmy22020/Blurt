import { afterEach, describe, expect, it, vi } from "vitest";
import type { AuthClient, AuthTokens } from "../src/auth.js";
import { InMemoryKeychain, InMemoryStorageBackend, LocalBlurtStore } from "../src/index.js";

const originalFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = originalFetch;
});

function makeClient(refresh: (token: string) => Promise<AuthTokens>): AuthClient {
  return {
    register: async () => ({ accessToken: "a", refreshToken: "r", user: { id: "u", email: "a@b.com" } }),
    login: async () => ({ accessToken: "a", refreshToken: "r", user: { id: "u", email: "a@b.com" } }),
    refresh,
    logout: async () => {},
    listSessions: async () => [],
    revokeSession: async () => {},
    deleteAccount: async () => {},
    requestPasswordReset: async () => {},
    confirmPasswordReset: async () => {},
  };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

describe("access token expiry", () => {
  it("refreshes instead of signing out when the stored access token has expired on relaunch", async () => {
    const keychain = new InMemoryKeychain();
    await keychain.setSecret("blurt", "access-token", "expired-access");
    await keychain.setSecret("blurt", "refresh-token", "valid-refresh");
    await keychain.setSecret("blurt", "user", JSON.stringify({ id: "u", email: "a@b.com" }));

    const refresh = vi.fn(async (): Promise<AuthTokens> => ({
      accessToken: "fresh-access",
      refreshToken: "rotated-refresh",
      user: { id: "u", email: "a@b.com" },
    }));
    const store = new LocalBlurtStore(new InMemoryStorageBackend(), {
      authClient: makeClient(refresh),
      keychain,
      baseUrl: "http://localhost:3000",
    });
    globalThis.fetch = vi.fn(async (url: unknown, init?: RequestInit) => {
      if (String(url).includes("/auth/sessions")) {
        const auth = String((init?.headers as Record<string, string> | undefined)?.authorization ?? "");
        return auth === "Bearer expired-access"
          ? json({ error: { code: "unauthorized" } }, 401)
          : json({ sessions: [] }, 200);
      }
      return json({}, 200);
    }) as unknown as typeof fetch;

    await store.init();

    expect(store.getAuthState()).toBe("signed-in");
    expect(refresh).toHaveBeenCalledWith("valid-refresh");
    expect(await keychain.getSecret("blurt", "access-token")).toBe("fresh-access");
    expect(await keychain.getSecret("blurt", "refresh-token")).toBe("rotated-refresh");
  });

  it("refreshes and retries a request when the access token expires mid-session", async () => {
    const keychain = new InMemoryKeychain();
    await keychain.setSecret("blurt", "access-token", "old-access");
    await keychain.setSecret("blurt", "refresh-token", "valid-refresh");
    await keychain.setSecret("blurt", "user", JSON.stringify({ id: "u", email: "a@b.com" }));

    let accessExpired = false;
    const refresh = vi.fn(async (): Promise<AuthTokens> => {
      accessExpired = false;
      return {
        accessToken: "new-access",
        refreshToken: "rotated-refresh",
        user: { id: "u", email: "a@b.com" },
      };
    });
    const store = new LocalBlurtStore(new InMemoryStorageBackend(), {
      authClient: makeClient(refresh),
      keychain,
      baseUrl: "http://localhost:3000",
    });

    const postedWith: string[] = [];
    globalThis.fetch = vi.fn(async (url: unknown, init?: RequestInit) => {
      const auth = String((init?.headers as Record<string, string> | undefined)?.authorization ?? "");
      if (String(url).includes("/auth/sessions")) return json({ sessions: [] }, 200);
      if (String(url).includes("/auth/refresh")) return json({}, 200);
      if (String(url).includes("/api/v1/thoughts") && init?.method === "POST") {
        postedWith.push(auth);
        if (auth === "Bearer old-access" && accessExpired) {
          return json({ error: { code: "unauthorized" } }, 401);
        }
        const body = JSON.parse(String(init.body)) as { id: string; text: string; createdAt: string };
        return json({ ...body, receivedAt: new Date().toISOString() }, 201);
      }
      return json({}, 200);
    }) as unknown as typeof fetch;

    await store.init();
    accessExpired = true;
    const thought = await store.saveThought("hi", "k1");

    expect(store.getAuthState()).toBe("signed-in");
    expect(thought.savedLocally).toBe(false);
    expect(refresh).toHaveBeenCalledWith("valid-refresh");
    expect(postedWith).toEqual(["Bearer old-access", "Bearer new-access"]);
    expect(await keychain.getSecret("blurt", "refresh-token")).toBe("rotated-refresh");
  });
});
