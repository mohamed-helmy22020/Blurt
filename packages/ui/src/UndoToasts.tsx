import React from "react";
import type { Thought } from "@blurt/core";
import styles from "./UndoToasts.module.css";

export type UndoToastsProps = {
  thoughts: Thought[];
  onUndo: (id: string) => void;
};

export function UndoToasts({ thoughts, onUndo }: UndoToastsProps) {
  if (thoughts.length === 0) return null;
  return (
    <div className={styles.stack}>
      {thoughts.map((thought) => (
        <div key={thought.id} className={styles.toast} role="status">
          <span className={styles.label}>Thought deleted</span>
          <p className={styles.text}>{thought.text}</p>
          <button
            type="button"
            className={styles.undo}
            onClick={() => onUndo(thought.id)}
            aria-label={`Undo delete of thought: ${thought.text}`}
          >
            Undo
          </button>
        </div>
      ))}
    </div>
  );
}
