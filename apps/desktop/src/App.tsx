import React, { useState } from "react";
import { CaptureBox, EmptyState, SettingsScreen, Stream } from "@blurt/ui";
import type { Thought } from "@blurt/core";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { invoke } from "@tauri-apps/api/core";
import { AppHeader } from "./components/AppHeader.js";
import { AuthScreen } from "./components/AuthScreen.js";
import { PasswordResetFlow } from "./components/PasswordResetFlow.js";
import { useAppBootstrap } from "./hooks/useAppBootstrap.js";
import { useAuthFlow } from "./hooks/useAuthFlow.js";
import { useDesktopSettings } from "./hooks/useDesktopSettings.js";
import { useKeyboardShortcuts } from "./hooks/useKeyboardShortcuts.js";
import { useSearch } from "./hooks/useSearch.js";
import { useSettingsActions } from "./hooks/useSettingsActions.js";
import { useThoughtActions } from "./hooks/useThoughtActions.js";
import { store } from "./store.js";
import styles from "./App.module.css";

export function App() {
  const [isCapture] = useState(() => {
    try {
      return getCurrentWindow().label === "capture";
    } catch {
      return false;
    }
  });
  const [pendingDeletes, setPendingDeletes] = useState<Map<string, Thought>>(new Map());

  const bootstrap = useAppBootstrap();
  const settings = useDesktopSettings(bootstrap.settingsOpen, bootstrap.authState);
  const auth = useAuthFlow(bootstrap.setAuthState, bootstrap.setSnapshotProgress, bootstrap.refresh);
  const search = useSearch(bootstrap.thoughts);
  const thoughts = useThoughtActions(
    bootstrap.thoughts, bootstrap.setThoughts, pendingDeletes, setPendingDeletes, isCapture, bootstrap.refresh,
  );
  const actions = useSettingsActions({
    setAutostart: bootstrap.setAutostart,
    setShortcut: bootstrap.setShortcut,
    setShortcutError: settings.setShortcutError,
    setDeleteError: settings.setDeleteError,
    setError: auth.setError,
    setSessions: settings.setSessions,
    setAuthState: bootstrap.setAuthState,
    setThoughts: bootstrap.setThoughts,
    clearCredentials: auth.clearCredentials,
  });

  useKeyboardShortcuts(isCapture, search.focusSearch, bootstrap.setSettingsOpen, search.reset);

  if (isCapture) {
    return (
      <main className={styles.captureShell}>
        <div className={styles.captureHeader}>
          <button
            type="button"
            className={styles.captureClose}
            aria-label="Close"
            onClick={() => void invoke("hide_capture_window")}
          >
            ×
          </button>
        </div>
        <CaptureBox onSave={thoughts.handleSave} />
      </main>
    );
  }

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
          onBack={auth.closeReset}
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
        onForgotPassword={auth.openResetRequest}
      />
    );
  }

  if (bootstrap.settingsOpen) {
    return (
      <SettingsScreen
        accountEmail={store.getAccount?.()?.email ?? undefined}
        sessions={settings.sessions.map((s) => ({ ...s, lastUsedAt: s.lastUsedAt ?? s.createdAt }))}
        autostart={bootstrap.autostart}
        onAutostartChange={actions.handleAutostartChange}
        shortcut={bootstrap.shortcut}
        onShortcutChange={actions.handleShortcutChange}
        shortcutError={settings.shortcutError}
        version={bootstrap.version}
        onRevoke={actions.handleRevoke}
        onBack={() => bootstrap.setSettingsOpen(false)}
        onExport={(format) => void actions.handleExport(format)}
        onDeleteAccount={(password) => void actions.handleDeleteAccount(password)}
        deleteError={settings.deleteError}
        privacyHref="/privacy-policy.html"
        termsHref="/terms.html"
      />
    );
  }

  return (
    <main className={styles.shell}>
      <AppHeader
        onOpenSettings={() => bootstrap.setSettingsOpen(true)}
        onLogout={actions.handleLogout}
      />
      <CaptureBox onSave={thoughts.handleSave} />
      {auth.error ? <p className={styles.inlineError}>{auth.error}</p> : null}
      <input
        ref={search.inputRef}
        className={styles.searchInput}
        type="search"
        placeholder="Search thoughts"
        aria-label="Search thoughts"
        value={search.searchQuery}
        onChange={(e) => search.setSearchQuery(e.target.value)}
      />
      {bootstrap.snapshotProgress !== null ? (
        <p className={styles.status}>Downloading snapshot… {bootstrap.snapshotProgress} thoughts</p>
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
      {(() => {
        // A thought waiting for the undo window is gone from the main list but
        // may still be in the store's search snapshot until the delete completes.
        const list = (search.searchResults ?? bootstrap.thoughts).filter(
          (t) => !pendingDeletes.has(t.id),
        );
        if (list.length === 0 && pendingDeletes.size === 0) return <EmptyState />;
        return (
          <Stream
            thoughts={list}
            onCopy={thoughts.handleCopy}
            onDelete={thoughts.handleDelete}
            copiedId={thoughts.copiedId}
          />
        );
      })()}
    </main>
  );
}
