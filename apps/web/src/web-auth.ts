import type { AuthState, SessionInfo, User } from "@blurt/core";
import { AuthClientError, type AuthTokens, type HttpAuthClient, type Keychain } from "@blurt/native";
import { UnauthorizedError } from "./api.js";

const SERVICE = "blurt";
const KEYS = { refresh: "refresh-token", access: "access-token", user: "user" } as const;

function readUser(raw: string | null): User | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as User;
  } catch {
    return null;
  }
}

/** Reusable session: tokens live in the WebKeychain, not in component state. */
export class WebAuth {
  private authState: AuthState = "signed-out";
  private user: User | null = null;
  private accessToken: string | null = null;
  private readonly listeners = new Set<(state: AuthState) => void>();

  constructor(
    private readonly client: HttpAuthClient,
    private readonly keychain: Keychain,
  ) {}

  getAuthState(): AuthState {
    return this.authState;
  }

  getAccount(): User | null {
    return this.user;
  }

  getAccessToken(): string | null {
    return this.accessToken;
  }

  private accessTokenOrThrow(): string {
    if (!this.accessToken) throw new UnauthorizedError();
    return this.accessToken;
  }

  onAuthStateChange(listener: (state: AuthState) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private setAuthState(state: AuthState): void {
    this.authState = state;
    for (const listener of this.listeners) listener(state);
  }

  async init(): Promise<void> {
    const access = await this.keychain.getSecret(SERVICE, KEYS.access);
    const user = readUser(await this.keychain.getSecret(SERVICE, KEYS.user));
    if (access && user) {
      this.accessToken = access;
      this.user = user;
      this.setAuthState("signed-in");
      return;
    }
    const refresh = await this.keychain.getSecret(SERVICE, KEYS.refresh);
    if (!refresh) return;
    try {
      await this.persistTokens(await this.client.refresh(refresh));
      this.setAuthState("signed-in");
    } catch {
      await this.signOutLocal();
    }
  }

  private async persistTokens(tokens: AuthTokens): Promise<void> {
    await this.keychain.setSecret(SERVICE, KEYS.refresh, tokens.refreshToken);
    await this.keychain.setSecret(SERVICE, KEYS.access, tokens.accessToken);
    await this.keychain.setSecret(SERVICE, KEYS.user, JSON.stringify(tokens.user));
    this.accessToken = tokens.accessToken;
    this.user = tokens.user;
  }

  private async startSession(tokens: AuthTokens): Promise<User> {
    await this.persistTokens(tokens);
    this.setAuthState("signed-in");
    return tokens.user;
  }

  async register(email: string, password: string): Promise<User> {
    return this.startSession(await this.client.register(email, password));
  }

  async login(email: string, password: string): Promise<User> {
    return this.startSession(await this.client.login(email, password));
  }

  async logout(): Promise<void> {
    const refresh = await this.keychain.getSecret(SERVICE, KEYS.refresh);
    if (refresh) await this.client.logout(refresh).catch(() => {});
    await this.signOutLocal();
  }

  async signOutLocal(): Promise<void> {
    for (const key of [KEYS.refresh, KEYS.access, KEYS.user]) {
      await this.keychain.setSecret(SERVICE, key, "");
    }
    this.accessToken = null;
    this.user = null;
    this.setAuthState("signed-out");
  }

  private async refreshSession(): Promise<boolean> {
    const refresh = await this.keychain.getSecret(SERVICE, KEYS.refresh);
    if (!refresh) return false;
    try {
      await this.persistTokens(await this.client.refresh(refresh));
      return true;
    } catch {
      return false;
    }
  }

  async withAuth<T>(call: () => Promise<T>): Promise<T> {
    try {
      return await call();
    } catch (err) {
      if (!(err instanceof UnauthorizedError) && !(err instanceof AuthClientError && err.status === 401)) throw err;
      if (await this.refreshSession()) return call();
      await this.signOutLocal();
      throw new UnauthorizedError();
    }
  }

  async listSessions(): Promise<SessionInfo[]> {
    if (!this.accessToken) return [];
    const sessions = await this.withAuth(() => this.client.listSessions(this.accessTokenOrThrow()));
    return sessions.map((s) => ({ ...s, lastUsedAt: s.lastUsedAt ?? s.createdAt }));
  }

  async revokeSession(id: string): Promise<void> {
    if (!this.accessToken) return;
    await this.withAuth(() => this.client.revokeSession(this.accessTokenOrThrow(), id));
  }

  requestPasswordReset(email: string): Promise<void> {
    return this.client.requestPasswordReset(email);
  }

  confirmPasswordReset(email: string, code: string, password: string): Promise<void> {
    return this.client.confirmPasswordReset(email, code, password);
  }

  async deleteAccount(password: string): Promise<void> {
    if (!this.accessToken) throw new Error("not signed in");
    await this.withAuth(() => this.client.deleteAccount(this.accessTokenOrThrow(), password));
    await this.signOutLocal();
  }
}
