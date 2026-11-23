import React, { useState } from "react";
import styles from "./SettingsScreen.module.css";
import { ThemeToggle } from "./ThemeToggle.js";
import { useShortcutCapture } from "./useShortcutCapture.js";

export type SessionView = {
  id: string;
  userAgent: string;
  createdAt: string;
  expiresAt: string;
  revokedAt?: string;
  lastUsedAt: string;
};

export type SettingsScreenProps = {
  accountEmail?: string | undefined;
  sessions: SessionView[];
  autostart?: boolean | undefined;
  onAutostartChange?: (value: boolean) => void;
  shortcut?: string | undefined;
  onShortcutChange?: (shortcut: string) => void | Promise<void>;
  shortcutError?: string | null | undefined;
  version: string;
  onRevoke: (id: string) => void;
  onBack: () => void;
  onExport?: (format: "json" | "markdown" | "text") => void;
  onDeleteAccount?: (password: string) => void | Promise<void>;
  deleteError?: string | null | undefined;
  privacyHref?: string;
  termsHref?: string;
};

export function SettingsScreen({
  accountEmail,
  sessions,
  autostart,
  onAutostartChange,
  shortcut,
  onShortcutChange,
  shortcutError,
  version,
  onRevoke,
  onBack,
  onExport,
  onDeleteAccount,
  deleteError,
  privacyHref,
  termsHref,
}: SettingsScreenProps) {
  const [deletePassword, setDeletePassword] = useState("");
  const capture = useShortcutCapture(onShortcutChange);
  const handleDeleteAccount = () => {
    if (!onDeleteAccount) return;
    void onDeleteAccount(deletePassword);
  };
  return (
    <div className={styles.wrap}>
      <button type="button" onClick={onBack}>
        Back
      </button>
      <h1>Settings</h1>
      <p className={styles.row}>Account: {accountEmail ?? "signed out"}</p>
      {shortcut !== undefined ? (
        <div className={styles.row}>
          <span>Shortcut: {capture.recording ? "Press new shortcut…" : shortcut}</span>
          {onShortcutChange ? (
            <button
              type="button"
              className={styles.smallButton}
              onClick={capture.toggle}
              onKeyDown={capture.onKeyDown}
            >
              {capture.recording ? "Cancel" : "Change"}
            </button>
          ) : null}
        </div>
      ) : null}
      {shortcutError ? <p className={styles.error}>{shortcutError}</p> : null}
      <p className={styles.row}>Version: {version}</p>
      {onAutostartChange ? (
        <label className={styles.row}>
          <input
            type="checkbox"
            checked={autostart ?? false}
            onChange={(e) => onAutostartChange(e.target.checked)}
          />
          Autostart
        </label>
      ) : null}
      <h2>Appearance</h2>
      <ThemeToggle />
      <h2>Sessions</h2>
      <ul className={styles.list}>
        {sessions.map((s) => (
          <li key={s.id} className={styles.session}>
            <span>{s.userAgent}</span>
            <span className={styles.meta}>last used {new Date(s.lastUsedAt).toLocaleString()}</span>
            <button type="button" onClick={() => onRevoke(s.id)}>
              Revoke
            </button>
          </li>
        ))}
      </ul>
      {onExport ? (
        <div className={styles.row}>
          <button type="button" onClick={() => onExport("json")}>
            Export JSON
          </button>
          <button type="button" onClick={() => onExport("markdown")}>
            Export Markdown
          </button>
          <button type="button" onClick={() => onExport("text")}>
            Export Text
          </button>
        </div>
      ) : null}
      {onDeleteAccount ? (
        <section className={styles.delete}>
          <h2>Delete account</h2>
          <p className={styles.row}>
            This permanently deletes your account, thoughts, sessions, and local data. This cannot be undone.
          </p>
          <label className={styles.row} htmlFor="delete-account-password">
            <span>Confirm with your password</span>
            <input
              id="delete-account-password"
              type="password"
              placeholder="Password"
              value={deletePassword}
              onChange={(e) => setDeletePassword(e.target.value)}
            />
          </label>
          {deleteError ? <p className={styles.error}>{deleteError}</p> : null}
          <button type="button" className={styles.danger} onClick={handleDeleteAccount}>
            Delete account
          </button>
        </section>
      ) : null}
      {(privacyHref || termsHref) ? (
        <nav className={styles.links}>
          {privacyHref ? <a className={styles.link} href={privacyHref}>Privacy policy</a> : null}
          {privacyHref && termsHref ? <span className={styles.sep} aria-hidden="true"> · </span> : null}
          {termsHref ? <a className={styles.link} href={termsHref}>Terms</a> : null}
        </nav>
      ) : null}
    </div>
  );
}
