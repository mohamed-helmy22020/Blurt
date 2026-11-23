import React, { useState } from "react";
import { CaptureBox, EmptyState, SettingsScreen, Stream } from "@blurt/ui";
import type { Thought } from "@blurt/core";
import { AppHeader } from "./components/AppHeader.js";
import { AuthScreen } from "./components/AuthScreen.js";
import { PasswordResetFlow } from "./components/PasswordResetFlow.js";
import { useAppBootstrap } from "./hooks/useAppBootstrap.js";
import { useAuthFlow } from "./hooks/useAuthFlow.js";
import { useKeyboardShortcuts } from "./hooks/useKeyboardShortcuts.js";
import { useSearch } from "./hooks/useSearch.js";
import { useSettingsActions } from "./hooks/useSettingsActions.js";
import { useThoughtActions } from "./hooks/useThoughtActions.js";
import { useWebSettings } from "./hooks/useWebSettings.js";
import { store } from "./store.js";
import styles from "./App.module.css";

export function App() {
  const [pendingDeletes, setPendingDeletes] = useState<Map<string, Thought>>(new Map());

  const bootstrap = useAppBootstrap();
  const auth = useAuthFlow(bootstrap.setAuthState, bootstrap.refresh);
  const search = useSearch(bootstrap.thoughts);
  const thoughts = useThoughtActions(
    bootstrap.thoughts, bootstrap.setThoughts, bootstrap.syncFromStore,
    pendingDeletes, setPendingDeletes,
  );
  const settings = useWebSettings(bootstrap.settingsOpen, bootstrap.authState);
  const actions = useSettingsActions({
    setAuthState: bootstrap.setAuthState,
    setThoughts: bootstrap.setThoughts,
    setSessions: settings.setSessions,
    setDeleteError: settings.setDeleteError,
    setError: auth.setError,
    clearCredentials: auth.clearCredentials,
  });

  useKeyboardShortcuts(search.setSearchOpen, bootstrap.setSettingsOpen, search.reset);

  if (!bootstrap.authReady) {
    return (
      <main className={styles.loadingShell}>
        <p className={styles.status}>Loading…</p>
      </main>
    );
  }

  if (bootstrap.authState !== "signed-in") {
    if (auth.resetMode !== "none") {
      return (
        <PasswordResetFlow
          mode={auth.resetMode}
          email={auth.email}
          code={auth.resetCode}
          password={auth.resetPassword}
          error={auth.error}
          onEmailChange={auth.setEmail}
          onCodeChange={auth.setResetCode}
          onPasswordChange={auth.setResetPassword}
          onRequestSubmit={() => void auth.requestReset()}
          onConfirmSubmit={() => void auth.confirmReset()}
          onBack={() => auth.setResetMode("none")}
        />
      );
    }
    return (
      <AuthScreen
        email={auth.email}
        password={auth.password}
        error={auth.error}
        onEmailChange={auth.setEmail}
        onPasswordChange={auth.setPassword}
        onLogin={() => void auth.handleAuth("login")}
        onRegister={() => void auth.handleAuth("register")}
        onForgotPassword={() => auth.setResetMode("request")}
      />
    );
  }

  if (bootstrap.settingsOpen) {
    return (
      <SettingsScreen
        accountEmail={store.getAccount()?.email}
        sessions={settings.sessions.map((s) => ({ ...s, lastUsedAt: s.lastUsedAt ?? s.createdAt }))}
        version="web"
        onRevoke={(id) => void actions.handleRevoke(id)}
        onBack={() => bootstrap.setSettingsOpen(false)}
        onExport={(format) => void actions.handleExport(format)}
        onDeleteAccount={(password) => void actions.handleDeleteAccount(password)}
        deleteError={settings.deleteError}
        privacyHref="/privacy-policy.html"
        termsHref="/terms.html"
      />
    );
  }

  const pendingCount = store.getPendingCount();
  const list = search.searchResults ?? bootstrap.thoughts;

  return (
    <main className={styles.shell}>
      <AppHeader
        onOpenSettings={() => bootstrap.setSettingsOpen(true)}
        onLogout={() => void actions.handleLogout()}
      />
      <CaptureBox onSave={thoughts.handleSave} />
      {auth.error || bootstrap.error ? (
        <p className={styles.inlineError}>{auth.error ?? bootstrap.error}</p>
      ) : null}
      {!bootstrap.online || pendingCount > 0 ? (
        <p className={styles.status}>
          {!bootstrap.online ? "Offline — " : ""}
          {pendingCount > 0 ? `${pendingCount} thought${pendingCount === 1 ? "" : "s"} waiting to sync.` : "Changes will sync when you are back online."}
        </p>
      ) : null}
      {search.searchOpen ? (
        <input
          autoFocus
          className={styles.searchInput}
          type="search"
          placeholder="Search loaded thoughts"
          aria-label="Search thoughts"
          value={search.searchQuery}
          onChange={(e) => search.setSearchQuery(e.target.value)}
        />
      ) : null}
      {pendingDeletes.size > 0 ? (
        <div className={styles.undoBar}>
          {Array.from(pendingDeletes.keys()).map((id) => (
            <button key={id} type="button" className={styles.undoButton} onClick={() => thoughts.handleUndo(id)}>
              Undo delete
            </button>
          ))}
        </div>
      ) : null}
      {list.length === 0 && pendingDeletes.size === 0 ? <EmptyState /> : null}
      <Stream thoughts={list} onCopy={thoughts.handleCopy} onDelete={thoughts.handleDelete} />
      {bootstrap.nextCursor && !search.searchResults ? (
        <div className={styles.loadMoreRow}>
          <button
            type="button"
            className={styles.loadMoreButton}
            disabled={bootstrap.loadingMore}
            onClick={() => void bootstrap.loadMore()}
          >
            {bootstrap.loadingMore ? "Loading…" : "Load more"}
          </button>
        </div>
      ) : null}
    </main>
  );
}
