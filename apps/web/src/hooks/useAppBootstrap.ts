import { useCallback, useEffect, useState } from "react";
import type { Thought } from "@blurt/core";
import { store } from "../store.js";

function message(err: unknown): string {
  return err instanceof Error ? err.message : "Unknown error";
}

export function useAppBootstrap() {
  const [thoughts, setThoughts] = useState<Thought[]>([]);
  const [nextCursor, setNextCursor] = useState<string | undefined>();
  const [authState, setAuthState] = useState(store.getAuthState());
  const [authReady, setAuthReady] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [online, setOnline] = useState(() => typeof navigator === "undefined" || navigator.onLine);
  const [error, setError] = useState<string | null>(null);

  const syncFromStore = useCallback(() => {
    setThoughts(store.getLoadedThoughts());
    setNextCursor(store.getNextCursor());
  }, []);

  const refresh = useCallback(async () => {
    setError(null);
    try {
      await store.sync();
      syncFromStore();
    } catch (err) {
      syncFromStore();
      setError(message(err));
    }
  }, [syncFromStore]);

  const loadMore = useCallback(async () => {
    const cursor = store.getNextCursor();
    if (!cursor || loadingMore) return;
    setLoadingMore(true);
    setError(null);
    try {
      await store.listThoughts({ cursor });
      syncFromStore();
    } catch (err) {
      setError(message(err));
    } finally {
      setLoadingMore(false);
    }
  }, [loadingMore, syncFromStore]);

  useEffect(() => {
    let active = true;
    const unsub = store.onAuthStateChange((state) => {
      if (!active) return;
      setAuthState(state);
      syncFromStore();
    });
    void (async () => {
      await store.init();
      if (!active) return;
      setAuthState(store.getAuthState());
      if (store.getAuthState() === "signed-in") await refresh();
      else syncFromStore();
    })().finally(() => {
      if (active) setAuthReady(true);
    });
    return () => {
      active = false;
      unsub();
    };
  }, [refresh, syncFromStore]);

  useEffect(() => {
    const onOnline = () => {
      setOnline(true);
      void store.flushPending().then(syncFromStore).catch(() => {});
    };
    const onOffline = () => setOnline(false);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, [syncFromStore]);

  return {
    thoughts, setThoughts, nextCursor, authState, setAuthState, authReady,
    settingsOpen, setSettingsOpen, loadingMore, online, error, setError,
    refresh, loadMore, syncFromStore,
  };
}
