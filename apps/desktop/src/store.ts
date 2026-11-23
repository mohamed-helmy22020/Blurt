import { LocalBlurtStore, LocalStorageBackend, HttpAuthClient, TauriKeychain } from "@blurt/native";

export const store = new LocalBlurtStore(new LocalStorageBackend("blurt.thoughts"), {
  authClient: new HttpAuthClient("http://localhost:3000"),
  keychain: new TauriKeychain(),
  baseUrl: "http://localhost:3000",
});
