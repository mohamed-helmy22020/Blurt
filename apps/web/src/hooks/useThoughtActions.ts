import { useCallback, useEffect, useRef } from "react";
import type { Dispatch, SetStateAction } from "react";
import type { Thought } from "@blurt/core";
import { store } from "../store.js";

const UNDO_WINDOW_MS = 5000;

export function useThoughtActions(
  thoughts: Thought[],
  setThoughts: Dispatch<SetStateAction<Thought[]>>,
  syncFromStore: () => void,
  pendingDeletes: Map<string, Thought>,
  setPendingDeletes: Dispatch<SetStateAction<Map<string, Thought>>>,
) {
  const timers = useRef(new Map<string, number>());

  useEffect(() => {
    const running = timers.current;
    return () => {
      for (const timer of running.values()) window.clearTimeout(timer);
      running.clear();
    };
  }, []);

  const handleSave = useCallback(async (text: string) => {
    await store.saveThought(text, crypto.randomUUID());
    syncFromStore();
  }, [syncFromStore]);

  const handleDelete = useCallback((id: string) => {
    const target = thoughts.find((t) => t.id === id);
    if (!target || timers.current.has(id)) return;
    setThoughts((prev) => prev.filter((t) => t.id !== id));
    setPendingDeletes((prev) => new Map(prev).set(id, target));
    const timer = window.setTimeout(() => {
      timers.current.delete(id);
      void store.deleteThought(id).catch(() => {});
      setPendingDeletes((prev) => {
        const next = new Map(prev);
        next.delete(id);
        return next;
      });
    }, UNDO_WINDOW_MS);
    timers.current.set(id, timer);
  }, [thoughts, setThoughts, setPendingDeletes]);

  const handleUndo = useCallback((id: string) => {
    const target = pendingDeletes.get(id);
    if (!target) return;
    const timer = timers.current.get(id);
    if (timer !== undefined) window.clearTimeout(timer);
    timers.current.delete(id);
    setThoughts((prev) => [target, ...prev.filter((t) => t.id !== id)]);
    setPendingDeletes((prev) => {
      const next = new Map(prev);
      next.delete(id);
      return next;
    });
  }, [pendingDeletes, setThoughts, setPendingDeletes]);

  const handleCopy = useCallback(async (thought: Thought) => {
    try {
      await navigator.clipboard.writeText(thought.text);
    } catch {
      // Clipboard permission denied; nothing else to do.
    }
  }, []);

  return { handleSave, handleDelete, handleUndo, handleCopy };
}
