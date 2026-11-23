import { useCallback } from "react";
import type { Dispatch, SetStateAction } from "react";
import type { SessionView } from "@blurt/ui";
import type { Thought } from "@blurt/core";
import { invoke } from "@tauri-apps/api/core";
import { save } from "@tauri-apps/plugin-dialog";
import { store } from "../store.js";
import type { AuthState } from "./useDesktopSettings.js";

type Setter<T> = Dispatch<SetStateAction<T>>;

export type SettingsSetters = {
  setAutostart: Setter<boolean>;
  setShortcut: Setter<string>;
  setShortcutError: Setter<string | null>;
  setDeleteError: Setter<string | null>;
  setError: Setter<string | null>;
  setSessions: Dispatch<SetStateAction<SessionView[]>>;
  setAuthState: Setter<AuthState>;
  setThoughts: Setter<Thought[]>;
  clearCredentials: () => void;
};

export type ExportFormat = "json" | "markdown" | "text";

export function useSettingsActions(setters: SettingsSetters) {
  const { setAutostart, setShortcut, setShortcutError, setDeleteError, setError, setSessions, setAuthState, setThoughts, clearCredentials } = setters;

  const handleAutostartChange = useCallback(async (value: boolean) => {
    setAutostart(value);
    await invoke("autostart_set", { enabled: value });
  }, [setAutostart]);

  const handleShortcutChange = useCallback(async (value: string) => {
    setShortcutError(null);
    try {
      await invoke("set_global_shortcut", { shortcut: value });
      setShortcut(value);
    } catch (e) {
      setShortcutError(e instanceof Error ? e.message : String(e));
    }
  }, [setShortcut, setShortcutError]);

  const handleRevoke = useCallback(async (id: string) => {
    await store.revokeSession?.(id);
    setSessions((prev) => prev.filter((x) => x.id !== id));
  }, [setSessions]);

  const handleExport = useCallback(async (format: ExportFormat) => {
    const content = await store.exportAll(format);
    const extension = format === "json" ? "json" : format === "markdown" ? "md" : "txt";
    const path = await save({ defaultPath: `blurt-export.${extension}` });
    if (!path) return;
    await invoke("write_file", { path, content });
  }, []);

  const handleDeleteAccount = useCallback(async (password: string) => {
    setError(null);
    setDeleteError(null);
    try {
      await store.deleteAccount(password);
    } catch {
      setDeleteError("Couldn't delete your account. Check your password and try again.");
    }
  }, [setDeleteError, setError]);

  const handleLogout = useCallback(() => {
    void store.logout().then(() => {
      setAuthState("signed-out");
      setThoughts([]);
      setSessions([]);
      clearCredentials();
    });
  }, [setAuthState, setThoughts, setSessions, clearCredentials]);

  return { handleAutostartChange, handleShortcutChange, handleRevoke, handleExport, handleDeleteAccount, handleLogout };
}
