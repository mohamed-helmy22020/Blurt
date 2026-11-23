import { useCallback, useEffect, useState } from "react";
import type { Thought } from "@blurt/core";
import { getVersion } from "@tauri-apps/api/app";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { store } from "../store.js";

export function useAppBootstrap() {
  const [thoughts, setThoughts] = useState<Thought[]>([]);
  const [authState, setAuthState] = useState(store.getAuthState());
  const [authReady, setAuthReady] = useState(false);
  const [snapshotProgress, setSnapshotProgress] = useState<number | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [version, setVersion] = useState("");
  const [autostart, setAutostart] = useState(false);
  const [shortcut, setShortcut] = useState("Super+Shift+Space");

  const refresh = useCallback(async () => {
    store.reloadFromBackend?.();
    const { items } = await store.listThoughts();
    setThoughts(items);
  }, []);

  useEffect(() => {
    void getVersion().then(setVersion).catch(() => {});
    void invoke<boolean>("autostart_enabled").then(setAutostart).catch(() => {});
    void invoke<string>("get_global_shortcut").then(setShortcut).catch(() => {});
    let unlistenSettings: (() => void) | null = null;
    let unlistenThoughts: (() => void) | null = null;
    let unlistenCapture: (() => void) | null = null;
    void listen("open-settings", () => setSettingsOpen(true)).then((fn) => {
      unlistenSettings = fn;
    });
    void listen<{ thought?: Thought }>("thoughts-changed", (event) => {
      const thought = event.payload?.thought;
      if (thought) {
        store.ingestThought?.(thought);
        setThoughts((prev) => [thought, ...prev.filter((t) => t.id !== thought.id)]);
      }
      void refresh();
    }).then((fn) => {
      unlistenThoughts = fn;
    });
    void listen("capture-shown", () => {
      void store.flushOutbox?.();
      window.setTimeout(() => {
        document.querySelector("textarea")?.focus();
      }, 50);
    }).then((fn) => {
      unlistenCapture = fn;
    });
    void store.init().then(async () => {
      setAuthState(store.getAuthState());
      if (store.getAuthState() === "signed-in") {
        setSnapshotProgress(0);
        await store.downloadSnapshot?.((done) => setSnapshotProgress(done));
        await refresh();
        setSnapshotProgress(null);
      }
    }).finally(() => {
      setAuthReady(true);
    });
    void store.listThoughts().then(({ items }) => setThoughts(items));
    const unsubAuth = store.onAuthStateChange(setAuthState);
    const unsubChanges = store.subscribeToChanges?.(() => void refresh()) ?? (() => {});
    return () => {
      unsubAuth();
      unsubChanges();
      unlistenSettings?.();
      unlistenThoughts?.();
      unlistenCapture?.();
    };
  }, [refresh]);

  return {
    thoughts, setThoughts, authState, setAuthState, authReady, snapshotProgress, setSnapshotProgress,
    settingsOpen, setSettingsOpen, version, autostart, setAutostart,
    shortcut, setShortcut, refresh,
  };
}
