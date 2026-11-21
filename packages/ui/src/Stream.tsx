import React from "react";
import type { Thought } from "@blurt/core";
import styles from "./Stream.module.css";

export type StreamProps = {
  thoughts: Thought[];
  onCopy?: (thought: Thought) => void;
};

export function Stream({ thoughts, onCopy }: StreamProps) {
  if (thoughts.length === 0) return null;
  return (
    <ul className={styles.list}>
      {thoughts.map((t) => (
        <li key={t.id} className={styles.item} onClick={() => onCopy?.(t)}>
          <time className={styles.time} title={t.createdAt}>
            {new Date(t.createdAt).toLocaleString()}
          </time>
          <p className={styles.text}>{t.text}</p>
        </li>
      ))}
    </ul>
  );
}
