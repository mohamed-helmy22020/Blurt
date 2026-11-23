import { useEffect, useState } from "react";
import type { SessionView } from "@blurt/ui";
import { store } from "../store.js";

export type AuthState = ReturnType<typeof store.getAuthState>;

export function useDesktopSettings(settingsOpen: boolean, authState: AuthState) {
  const [sessions, setSessions] = useState<SessionView[]>([]);
  const [shortcutError, setShortcutError] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  useEffect(() => {
    if (settingsOpen && authState === "signed-in") {
      void store.listSessions?.().then((s) => setSessions(s ?? []));
    }
  }, [settingsOpen, authState]);

  return { sessions, setSessions, shortcutError, setShortcutError, deleteError, setDeleteError };
}
