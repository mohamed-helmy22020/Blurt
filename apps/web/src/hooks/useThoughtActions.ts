import { useCallback, useEffect, useRef, useState } from "react";
import type { Dispatch, SetStateAction } from "react";
import type { Thought } from "@blurt/core";
import { store } from "../store.js";

const UNDO_WINDOW_MS = 5000;
const COPIED_FEEDBACK_MS = 1500;

export function useThoughtActions(
  thoughts: Thought[],
  setThoughts: Dispatch<SetStateAction<Thought[]>>,
  syncFromStore: () => void,
  pendingDeletes: Map<string, Thought>,
  setPendingDeletes: Dispatch<SetStateAction<Map<string, Thought>>>,
) {
  const timers = useRef(new Map<string, number>());
  const committing = useRef(new Set<string>());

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
      committing.current.add(id);
      // Refresh after the store delete so search snapshots drop the thought too.
      void store.deleteThought(id).then(syncFromStore).catch(() => {}).finally(() => {
        committing.current.delete(id);
        setPendingDeletes((prev) => {
          const next = new Map(prev);
          next.delete(id);
          return next;
        });
      });
    }, UNDO_WINDOW_MS);
    timers.current.set(id, timer);
  }, [thoughts, setThoughts, setPendingDeletes, syncFromStore]);

  const handleUndo = useCallback((id: string) => {
    const target = pendingDeletes.get(id);
    if (!target) return;
    if (committing.current.has(id)) {
      // The delete is already in flight and cannot be reversed.
      setPendingDeletes((prev) => {
        const next = new Map(prev);
        next.delete(id);
        return next;
      });
      return;
    }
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
