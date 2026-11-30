import { useCallback, useEffect, useRef, useState } from "react";
import type { Dispatch, SetStateAction } from "react";
import type { Thought } from "@blurt/core";
import { invoke } from "@tauri-apps/api/core";
import { emit } from "@tauri-apps/api/event";
import { store } from "../store.js";

const UNDO_WINDOW_MS = 5000;
const COPIED_FEEDBACK_MS = 1500;

export function useThoughtActions(
  thoughts: Thought[],
  setThoughts: Dispatch<SetStateAction<Thought[]>>,
  pendingDeletes: Map<string, Thought>,
  setPendingDeletes: Dispatch<SetStateAction<Map<string, Thought>>>,
  isCapture: boolean,
  refresh: () => Promise<void>,
) {
  const handleSave = useCallback(async (text: string) => {
    const thought = await store.saveThought(text, crypto.randomUUID());
    await refresh();
    try {
      await emit("thoughts-changed", { thought });
    } catch {
      // ignore
    }
    if (isCapture) {
      try {
        await invoke("hide_capture_window");
      } catch {
        // ignore
      }
    }
  }, [isCapture, refresh]);

  const handleDelete = useCallback((id: string) => {
    const target = thoughts.find((t) => t.id === id);
    if (!target) return;
    setThoughts((prev) => prev.filter((t) => t.id !== id));
    setPendingDeletes((prev) => new Map(prev).set(id, target));
    window.setTimeout(() => {
      // Refresh after the store delete so search snapshots drop the thought too.
      void store.deleteThought(id).then(refresh).catch(() => {}).finally(() => {
        setPendingDeletes((prev) => {
          const next = new Map(prev);
          next.delete(id);
          return next;
        });
      });
    }, UNDO_WINDOW_MS);
  }, [thoughts, setThoughts, setPendingDeletes, refresh]);

  const handleUndo = useCallback((id: string) => {
    const target = pendingDeletes.get(id);
    if (!target) return;
    setThoughts((prev) => [target, ...prev]);
    setPendingDeletes((prev) => {
      const next = new Map(prev);
      next.delete(id);
      return next;
    });
  }, [pendingDeletes, setThoughts, setPendingDeletes]);

  const [copiedId, setCopiedId] = useState<string | null>(null);
  const copyTimer = useRef<number | null>(null);

  useEffect(() => () => {
    if (copyTimer.current !== null) window.clearTimeout(copyTimer.current);
  }, []);

  const handleCopy = useCallback(async (thought: Thought) => {
    try {
      await navigator.clipboard.writeText(thought.text);
    } catch {
      // Clipboard permission denied; don't claim the copy succeeded.
      return;
    }
    setCopiedId(thought.id);
    if (copyTimer.current !== null) window.clearTimeout(copyTimer.current);
    copyTimer.current = window.setTimeout(() => {
      setCopiedId(null);
      copyTimer.current = null;
    }, COPIED_FEEDBACK_MS);
  }, []);

  return { handleSave, handleDelete, handleUndo, handleCopy, copiedId };
}
