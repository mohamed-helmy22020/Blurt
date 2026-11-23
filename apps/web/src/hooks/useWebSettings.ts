import { useEffect, useState } from "react";
import type { SessionView } from "@blurt/ui";
import { store } from "../store.js";
import type { AuthState } from "./useAuthFlow.js";

export function useWebSettings(settingsOpen: boolean, authState: AuthState) {
  const [sessions, setSessions] = useState<SessionView[]>([]);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  useEffect(() => {
    if (!settingsOpen || authState !== "signed-in") return;
    let active = true;
    void store.listSessions?.().then((items) => {
      if (active) setSessions(items);
    }).catch(() => {
      if (active) setSessions([]);
    });
    return () => {
      active = false;
    };
  }, [settingsOpen, authState]);

  return { sessions, setSessions, deleteError, setDeleteError };
}
