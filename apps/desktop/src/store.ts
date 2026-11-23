import { LocalBlurtStore, LocalStorageBackend, HttpAuthClient, TauriKeychain } from "@blurt/native";
import { emit } from "@tauri-apps/api/event";

const apiBaseUrl = import.meta.env.VITE_API_BASE_URL || "http://localhost:3000";

export const store = new LocalBlurtStore(new LocalStorageBackend("blurt.thoughts"), {
  authClient: new HttpAuthClient(apiBaseUrl),
  keychain: new TauriKeychain(),
  baseUrl: apiBaseUrl,
  onThoughtsChange: () => {
    void emit("thoughts-changed").catch(() => {});
  },
});
