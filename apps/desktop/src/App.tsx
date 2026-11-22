import React, { useEffect, useState } from "react";
import { LocalBlurtStore, LocalStorageBackend } from "@blurt/native";
import type { Thought } from "@blurt/core";
import { CaptureBox, EmptyState, Stream } from "@blurt/ui";

const store = new LocalBlurtStore(new LocalStorageBackend("blurt.thoughts"));

export function App() {
  const [thoughts, setThoughts] = useState<Thought[]>([]);
  const [pendingDeletes, setPendingDeletes] = useState<Map<string, Thought>>(new Map());

  const refresh = async () => {
    const { items } = await store.listThoughts();
    setThoughts(items);
  };

  useEffect(() => {
    void refresh();
  }, []);

  const handleSave = async (text: string) => {
    await store.saveThought(text, crypto.randomUUID());
    await refresh();
  };

  const handleDelete = (id: string) => {
    const target = thoughts.find((t) => t.id === id);
    if (!target) return;
    setThoughts((prev) => prev.filter((t) => t.id !== id));
    setPendingDeletes((prev) => new Map(prev).set(id, target));
    window.setTimeout(() => {
      void store.deleteThought(id).then(() => {
        setPendingDeletes((prev) => {
          const next = new Map(prev);
          next.delete(id);
          return next;
        });
      });
    }, 5000);
  };

  const handleUndo = (id: string) => {
    const target = pendingDeletes.get(id);
    if (!target) return;
    setThoughts((prev) => [target, ...prev]);
    setPendingDeletes((prev) => {
      const next = new Map(prev);
      next.delete(id);
      return next;
    });
  };

  const handleCopy = async (thought: Thought) => {
    try {
      await navigator.clipboard.writeText(thought.text);
    } catch {
      // ignore
    }
  };

  return (
    <main style={{ padding: 24, fontFamily: "Schibsted Grotesk, sans-serif", maxWidth: 680 }}>
      <CaptureBox onSave={handleSave} />
      {pendingDeletes.size > 0 ? (
        <div style={{ marginTop: 8 }}>
          {Array.from(pendingDeletes.keys()).map((id) => (
            <button key={id} type="button" onClick={() => handleUndo(id)}>
              Undo delete
            </button>
          ))}
        </div>
      ) : null}
      {thoughts.length === 0 && pendingDeletes.size === 0 ? (
        <EmptyState />
      ) : (
        <Stream thoughts={thoughts} onCopy={handleCopy} onDelete={handleDelete} />
      )}
    </main>
  );
}
