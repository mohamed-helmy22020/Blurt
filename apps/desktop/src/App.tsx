import React, { useEffect, useState } from "react";
import { InMemoryBlurtStore } from "@blurt/core";
import type { Thought } from "@blurt/core";
import { CaptureBox, EmptyState, Stream } from "@blurt/ui";

const store = new InMemoryBlurtStore();

export function App() {
  const [thoughts, setThoughts] = useState<Thought[]>([]);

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

  return (
    <main style={{ padding: 24, fontFamily: "Schibsted Grotesk, sans-serif" }}>
      <CaptureBox onSave={handleSave} />
      {thoughts.length === 0 ? <EmptyState /> : <Stream thoughts={thoughts} />}
    </main>
  );
}
