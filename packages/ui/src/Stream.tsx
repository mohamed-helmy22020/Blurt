import React from "react";
import type { Thought } from "@blurt/core";
import styles from "./Stream.module.css";

export type StreamProps = {
  thoughts: Thought[];
  onCopy?: (thought: Thought) => void;
  onDelete?: (id: string) => void;
  copiedId?: string | null;
};

function dayLabel(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
  });
}

function relativeTime(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const sec = Math.round(diff / 1000);
  if (sec < 60) return "just now";
  const min = Math.round(sec / 60);
  if (min < 60) return `${min}m ago`;
  const hr = Math.round(min / 60);
  if (hr < 24) return `${hr}h ago`;
  const days = Math.round(hr / 24);
  return `${days}d ago`;
}

export function Stream({ thoughts, onCopy, onDelete, copiedId }: StreamProps) {
  const sorted = thoughts;

  let currentDay = "";
  const rows: React.ReactNode[] = [];
  for (const t of sorted) {
    const day = dayLabel(t.createdAt);
    if (day !== currentDay) {
      currentDay = day;
      rows.push(
        <li key={`day-${day}-${t.id}`} className={styles.day}>
          {day}
        </li>,
      );
    }
    rows.push(
      <li key={t.id} className={styles.item}>
        <button
          type="button"
          className={styles.copyTarget}
          onClick={() => onCopy?.(t)}
          aria-label={`Copy thought: ${t.text}`}
        >
          <span className={styles.text}>{t.text}</span>
          <small className={styles.meta}>
            <time title={new Date(t.createdAt).toLocaleString()} dateTime={t.createdAt}>
              {relativeTime(t.createdAt)}
            </time>
            {t.savedLocally ? <span className={styles.savedLocally}> · saved locally</span> : null}
            {copiedId === t.id ? (
              <span className={styles.copied} role="status">
                Copied to clipboard
              </span>
            ) : null}
          </small>
        </button>
        {onDelete ? (
          <button
            type="button"
            className={styles.delete}
            onClick={() => onDelete(t.id)}
          >
            Delete
          </button>
        ) : null}
      </li>,
    );
  }

  if (sorted.length === 0) return null;
  return <ul className={styles.list}>{rows}</ul>;
}
