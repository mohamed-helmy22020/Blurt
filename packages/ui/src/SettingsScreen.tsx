import React from "react";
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
}: SettingsScreenProps) {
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
      <button type="button" onClick={onBack}>
        Back
      </button>
    </div>
  );
}
