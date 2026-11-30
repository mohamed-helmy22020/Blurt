import React, { useState } from "react";
import { Navigate } from "react-router-dom";
import type { Thought } from "@blurt/core";
import { SettingsScreen } from "@blurt/ui";
import { AuthScreen } from "./components/AuthScreen.js";
import { LandingPage } from "./components/LandingPage.js";
import { LegalPage } from "./components/LegalPage.js";
import { PasswordResetFlow } from "./components/PasswordResetFlow.js";
import { ThoughtsView } from "./components/ThoughtsView.js";
import { useAppBootstrap } from "./hooks/useAppBootstrap.js";
import { useAppRoutes } from "./hooks/useAppRoutes.js";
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
  const routes = useAppRoutes(bootstrap.authState, bootstrap.authReady);
  const auth = useAuthFlow(bootstrap.setAuthState, bootstrap.refresh);
  const search = useSearch(bootstrap.thoughts);
  const thoughts = useThoughtActions(
    bootstrap.thoughts, bootstrap.setThoughts, bootstrap.syncFromStore,
    pendingDeletes, setPendingDeletes,
  );
  const settings = useWebSettings(routes.view === "settings", bootstrap.authState);
  const actions = useSettingsActions({
    setAuthState: bootstrap.setAuthState,
    setThoughts: bootstrap.setThoughts,
    setSessions: settings.setSessions,
    setDeleteError: settings.setDeleteError,
    setError: auth.setError,
    clearCredentials: auth.clearCredentials,
  });

  useKeyboardShortcuts(search.focusSearch, routes.openSettings, search.reset);

  if (routes.redirect) return <Navigate to={routes.redirect} replace />;

  switch (routes.view) {
    case "loading":
      return (
        <main className={styles.loadingShell}>
          <p className={styles.status}>Loading…</p>
        </main>
      );
    case "landing":
      return <LandingPage signedIn={bootstrap.authState === "signed-in"} />;
    case "privacy":
      return <LegalPage kind="privacy" />;
    case "terms":
      return <LegalPage kind="terms" />;
    case "auth":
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
    case "settings":
      return (
        <SettingsScreen
          accountEmail={store.getAccount()?.email}
          sessions={settings.sessions.map((s) => ({ ...s, lastUsedAt: s.lastUsedAt ?? s.createdAt }))}
          version="web"
          onRevoke={(id) => void actions.handleRevoke(id)}
          onBack={routes.closeSettings}
          onExport={(format) => void actions.handleExport(format)}
          onDeleteAccount={(password) => void actions.handleDeleteAccount(password)}
          deleteError={settings.deleteError}
          onLegalNavigate={routes.openLegal}
        />
      );
    case "thoughts":
      break;
  }

  return (
    <ThoughtsView
      thoughts={(search.searchResults ?? bootstrap.thoughts).filter((t) => !pendingDeletes.has(t.id))}
      pendingDeletes={pendingDeletes}
      status={{
        online: bootstrap.online,
        pendingCount: store.getPendingCount(),
        error: auth.error || bootstrap.error,
        nextCursor: bootstrap.nextCursor,
        loadingMore: bootstrap.loadingMore,
      }}
      search={{
        inputRef: search.inputRef,
        query: search.searchQuery,
        results: search.searchResults,
        onQueryChange: search.setSearchQuery,
      }}
      actions={{
        onSave: thoughts.handleSave,
        onCopy: thoughts.handleCopy,
        copiedId: thoughts.copiedId,
        onDelete: thoughts.handleDelete,
        onUndo: thoughts.handleUndo,
        onLoadMore: () => void bootstrap.loadMore(),
        onOpenSettings: routes.openSettings,
        onLogout: () => void actions.handleLogout(),
      }}
    />
  );
}
