import { useState } from "react";
import type { KeyboardEvent } from "react";

function keyToAccelerator(e: KeyboardEvent): string | null {
  if (["Control", "Shift", "Alt", "Meta", "OS"].includes(e.key)) return null;
  const parts: string[] = [];
  if (e.ctrlKey) parts.push("Ctrl");
  if (e.altKey) parts.push("Alt");
  if (e.shiftKey) parts.push("Shift");
  if (e.metaKey) parts.push(navigator.platform.toLowerCase().includes("mac") ? "Command" : "Super");
  if (parts.length === 0) return null;

  const key = e.key;
  let main: string;
  if (key === " ") main = "Space";
  else if (key.length === 1) main = key.toUpperCase();
  else if (
    /^F\d+$/.test(key) ||
    ["Escape", "Enter", "Tab", "Backspace", "Delete", "Insert", "Home", "End", "PageUp", "PageDown", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(key)
  ) main = key;
  else return null;

  return [...parts, main].join("+");
}

export function useShortcutCapture(onChange?: (shortcut: string) => void | Promise<void>) {
  const [recording, setRecording] = useState(false);

  const onKeyDown = (e: KeyboardEvent) => {
    if (!recording) return;
    e.preventDefault();
    e.stopPropagation();
    if (e.key === "Escape") {
      setRecording(false);
      return;
    }
    const next = keyToAccelerator(e);
    if (!next) return;
    setRecording(false);
    void onChange?.(next);
  };

  return { recording, toggle: () => setRecording((r) => !r), onKeyDown };
}
