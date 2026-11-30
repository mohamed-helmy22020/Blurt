import React from "react";
import type { RefObject } from "react";
import type { Thought } from "@blurt/core";
import { CaptureBox, EmptyState, Stream } from "@blurt/ui";
import { AppHeader } from "./AppHeader.js";
import styles from "../App.module.css";

type Status = {
  online: boolean;
  pendingCount: number;
  error: string | null;
  nextCursor: string | undefined;
  loadingMore: boolean;
};

type Search = {
  inputRef: RefObject<HTMLInputElement>;
  query: string;
  results: Thought[] | null;
  onQueryChange: (value: string) => void;
};

type Actions = {
  onSave: (value: string) => void | Promise<void>;
  onCopy: (thought: Thought) => void;
  copiedId: string | null;
  onDelete: (id: string) => void;
  onUndo: (id: string) => void;
  onLoadMore: () => void;
  onOpenSettings: () => void;
  onLogout: () => void;
};

export type ThoughtsViewProps = {
  thoughts: Thought[];
  pendingDeletes: Map<string, Thought>;
  status: Status;
  search: Search;
  actions: Actions;
};

export function ThoughtsView({ thoughts, pendingDeletes, status, search, actions }: ThoughtsViewProps) {
  return (
    <main className={styles.shell}>
      <AppHeader onOpenSettings={actions.onOpenSettings} onLogout={actions.onLogout} />
      <CaptureBox onSave={actions.onSave} />
      {status.error ? <p className={styles.inlineError}>{status.error}</p> : null}
      {!status.online || status.pendingCount > 0 ? (
        <p className={styles.status}>
          {!status.online ? "Offline — " : ""}
          {status.pendingCount > 0
            ? `${status.pendingCount} thought${status.pendingCount === 1 ? "" : "s"} waiting to sync.`
            : "Changes will sync when you are back online."}
        </p>
      ) : null}
      <input
        ref={search.inputRef}
        className={styles.searchInput}
        type="search"
        placeholder="Search loaded thoughts"
        aria-label="Search thoughts"
        value={search.query}
        onChange={(e) => search.onQueryChange(e.target.value)}
      />
      {pendingDeletes.size > 0 ? (
        <div className={styles.undoBar}>
          {Array.from(pendingDeletes.keys()).map((id) => (
            <button key={id} type="button" className={styles.undoButton} onClick={() => actions.onUndo(id)}>
              Undo delete
            </button>
          ))}
        </div>
      ) : null}
      {thoughts.length === 0 && pendingDeletes.size === 0 ? <EmptyState /> : null}
      <Stream
        thoughts={thoughts}
        onCopy={actions.onCopy}
        onDelete={actions.onDelete}
        copiedId={actions.copiedId}
      />
      {status.nextCursor && !search.results ? (
        <div className={styles.loadMoreRow}>
          <button
            type="button"
            className={styles.loadMoreButton}
            disabled={status.loadingMore}
            onClick={actions.onLoadMore}
          >
            {status.loadingMore ? "Loading…" : "Load more"}
          </button>
        </div>
      ) : null}
    </main>
  );
}
