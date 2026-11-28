import { useCallback } from "react";
import type { Dispatch, SetStateAction } from "react";
import type { SessionView } from "@blurt/ui";
import type { Thought } from "@blurt/core";
import { store } from "../store.js";
import type { AuthState } from "./useAuthFlow.js";

type Setter<T> = Dispatch<SetStateAction<T>>;
export type ExportFormat = "json" | "markdown" | "text";

export type SettingsSetters = {
  setAuthState: Setter<AuthState>;
  setThoughts: Setter<Thought[]>;
  setSessions: Setter<SessionView[]>;
  setDeleteError: Setter<string | null>;
  setError: Setter<string | null>;
  clearCredentials: () => void;
};

export function useSettingsActions({
  setAuthState, setThoughts, setSessions, setDeleteError, setError, clearCredentials,
}: SettingsSetters) {
  const handleRevoke = useCallback(async (id: string) => {
    await store.revokeSession(id);
    setSessions((prev) => prev.filter((s) => s.id !== id));
  }, [setSessions]);

  const handleExport = useCallback(async (format: ExportFormat) => {
    const content = await store.exportAll(format);
    const extension = format === "json" ? "json" : format === "markdown" ? "md" : "txt";
    const blob = new Blob([content], {
      type: format === "json" ? "application/json" : "text/plain;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `blurt-export.${extension}`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }, []);

  const handleDeleteAccount = useCallback(async (password: string) => {
    setError(null);
    setDeleteError(null);
    try {
      await store.deleteAccount(password);
      setAuthState(store.getAuthState());
      setThoughts([]);
      setSessions([]);
      clearCredentials();
    } catch {
      setDeleteError("Couldn't delete your account. Check your password and try again.");
    }
  }, [setAuthState, setThoughts, setSessions, setDeleteError, setError, clearCredentials]);

  const handleLogout = useCallback(async () => {
    await store.logout();
    setAuthState(store.getAuthState());
    setThoughts([]);
    setSessions([]);
    clearCredentials();
  }, [setAuthState, setThoughts, setSessions, clearCredentials]);

  return { handleRevoke, handleExport, handleDeleteAccount, handleLogout };
}
