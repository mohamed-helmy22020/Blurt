import { invoke } from "@tauri-apps/api/core";
import type { Keychain } from "./storage.js";

export class TauriKeychain implements Keychain {
  async getSecret(service: string, account: string): Promise<string | null> {
    return (await invoke<string | null>("get_secret", { service, account })) ?? null;
  }
  async setSecret(service: string, account: string, value: string): Promise<void> {
    await invoke("set_secret", { service, account, value });
  }
}
