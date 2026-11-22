import React, { useState } from "react";
import styles from "./SettingsScreen.module.css";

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
  autostart: boolean;
  onAutostartChange: (value: boolean) => void;
  shortcut: string;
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
  const handleDeleteAccount = () => {
    if (!onDeleteAccount) return;
    void onDeleteAccount(deletePassword);
  };
  return (
    <div className={styles.wrap}>
      <h1>Settings</h1>
      <p className={styles.row}>Account: {accountEmail ?? "signed out"}</p>
      <p className={styles.row}>Shortcut: {shortcut}</p>
      <p className={styles.row}>Version: {version}</p>
      <label className={styles.row}>
        <input
          type="checkbox"
          checked={autostart}
          onChange={(e) => onAutostartChange(e.target.checked)}
        />
        Autostart
      </label>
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
      <button type="button" onClick={onBack}>
        Back
      </button>
    </div>
  );
}
