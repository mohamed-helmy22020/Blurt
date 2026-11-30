import React from "react";
import styles from "./SettingsScreen.module.css";
import controlStyles from "./SettingsScreen.controls.module.css";
import { SettingsDeleteAccount } from "./SettingsDeleteAccount.js";
import { SettingsLegalLinks } from "./SettingsLegalLinks.js";
import type { SettingsLegalPage } from "./SettingsLegalLinks.js";
import { SettingsSessions } from "./SettingsSessions.js";
import { ThemeToggle } from "./ThemeToggle.js";
import { useShortcutCapture } from "./useShortcutCapture.js";

export type SessionView = {
  id: string;
  userAgent: string;
  createdAt: string;
  expiresAt: string;
  revokedAt?: string;
  lastUsedAt: string;
  current?: boolean;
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
  onLegalNavigate?: (page: SettingsLegalPage) => void;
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
  onLegalNavigate,
}: SettingsScreenProps) {
  const capture = useShortcutCapture(onShortcutChange);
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
      {shortcutError ? <p className={controlStyles.error}>{shortcutError}</p> : null}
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
      <SettingsSessions sessions={sessions} onRevoke={onRevoke} />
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
      <SettingsDeleteAccount onDelete={onDeleteAccount} error={deleteError} />
      <SettingsLegalLinks
        privacyHref={privacyHref}
        termsHref={termsHref}
        onNavigate={onLegalNavigate}
      />
    </div>
  );
}
