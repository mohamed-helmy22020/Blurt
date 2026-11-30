import type { SessionInfo } from "@blurt/core";

export class AuthClientError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
    this.name = "AuthClientError";
  }
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  user: { id: string; email: string };
}

export interface AuthClient {
  register(email: string, password: string): Promise<AuthTokens>;
  login(email: string, password: string): Promise<AuthTokens>;
  refresh(refreshToken: string): Promise<AuthTokens>;
  logout(refreshToken: string): Promise<void>;
  listSessions(accessToken: string): Promise<SessionInfo[]>;
  revokeSession(accessToken: string, id: string): Promise<void>;
  deleteAccount(accessToken: string, password: string): Promise<void>;
  requestPasswordReset(email: string): Promise<void>;
  confirmPasswordReset(email: string, code: string, password: string): Promise<void>;
}

export class HttpAuthClient implements AuthClient {
  constructor(private readonly baseUrl: string) {}

  private async request(path: string, body: unknown): Promise<AuthTokens> {
    const res = await fetch(`${this.baseUrl}${path}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      const data = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
      throw new Error(data?.error?.message ?? `request failed: ${res.status}`);
    }
    return (await res.json()) as AuthTokens;
  }

  register(email: string, password: string): Promise<AuthTokens> {
    return this.request("/api/v1/auth/register", { email, password });
  }

  login(email: string, password: string): Promise<AuthTokens> {
    return this.request("/api/v1/auth/login", { email, password });
  }

  async refresh(refreshToken: string): Promise<AuthTokens> {
    return this.request("/api/v1/auth/refresh", { refreshToken });
  }

  async logout(refreshToken: string): Promise<void> {
    await fetch(`${this.baseUrl}/api/v1/auth/logout`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ refreshToken }),
    });
  }

  async listSessions(accessToken: string): Promise<SessionInfo[]> {
    const res = await fetch(`${this.baseUrl}/api/v1/auth/sessions`, {
      headers: { authorization: `Bearer ${accessToken}` },
    });
    if (!res.ok) throw new AuthClientError("failed to list sessions", res.status);
    const data = (await res.json()) as { sessions: SessionInfo[] };
    return data.sessions;
  }

  async revokeSession(accessToken: string, id: string): Promise<void> {
    const res = await fetch(`${this.baseUrl}/api/v1/auth/sessions/${id}`, {
      method: "DELETE",
      headers: { authorization: `Bearer ${accessToken}` },
    });
    if (!res.ok) throw new AuthClientError("failed to revoke session", res.status);
  }

  async deleteAccount(accessToken: string, password: string): Promise<void> {
    const res = await fetch(`${this.baseUrl}/api/v1/auth/account`, {
      method: "DELETE",
      headers: { authorization: `Bearer ${accessToken}`, "content-type": "application/json" },
      body: JSON.stringify({ password }),
    });
    if (!res.ok) {
      const data = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
      throw new Error(data?.error?.message ?? `request failed: ${res.status}`);
    }
  }

  async requestPasswordReset(email: string): Promise<void> {
    await fetch(`${this.baseUrl}/api/v1/auth/password-reset/request`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email }),
    });
  }

  async confirmPasswordReset(email: string, code: string, password: string): Promise<void> {
    const res = await fetch(`${this.baseUrl}/api/v1/auth/password-reset/confirm`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email, code, password }),
    });
    if (!res.ok) throw new Error("reset failed");
  }
}
