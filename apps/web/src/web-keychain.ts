import type { Keychain } from "@blurt/native";

export const WEB_KEYCHAIN_PREFIX = "blurt.web.";

/** localStorage-backed Keychain for browser sessions. */
export class WebKeychain implements Keychain {
  private readonly prefix: string;

  constructor(prefix = WEB_KEYCHAIN_PREFIX) {
    this.prefix = prefix;
  }

  private key(account: string): string {
    return `${this.prefix}${account}`;
  }

  async getSecret(_service: string, account: string): Promise<string | null> {
    if (typeof localStorage === "undefined") return null;
    try {
      return localStorage.getItem(this.key(account));
    } catch {
      return null;
    }
  }

  async setSecret(_service: string, account: string, value: string): Promise<void> {
    if (typeof localStorage === "undefined") return;
    try {
      if (value) localStorage.setItem(this.key(account), value);
      else localStorage.removeItem(this.key(account));
    } catch {
      // Storage can be unavailable in private browsing; session stays in memory.
    }
  }

  private async clearSecrets(accounts: readonly string[]): Promise<void> {
    for (const account of accounts) {
      await this.setSecret("blurt", account, "");
    }
  }

  async clearSession(): Promise<void> {
    await this.clearSecrets(["refresh-token", "access-token", "user"]);
  }

  async clear(): Promise<void> {
    if (typeof localStorage === "undefined") return;
    try {
      for (let i = localStorage.length - 1; i >= 0; i--) {
        const key = localStorage.key(i);
        if (key?.startsWith(this.prefix)) localStorage.removeItem(key);
      }
    } catch {
      // ignore
    }
  }
}
