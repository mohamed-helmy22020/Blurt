import React from "react";
import { ThemeToggle } from "@blurt/ui";
import styles from "./AppHeader.module.css";

export type AppHeaderProps = {
  onOpenSettings: () => void;
  onLogout: () => void;
};

export function AppHeader({ onOpenSettings, onLogout }: AppHeaderProps) {
  return (
    <header className={styles.header}>
      <h1 className={styles.wordmark}>Blurt</h1>
      <div className={styles.headerActions}>
        <ThemeToggle />
        <button type="button" className={styles.iconButton} onClick={onOpenSettings}>
          Settings
        </button>
        <button type="button" className={styles.iconButton} onClick={onLogout}>
          Log out
        </button>
      </div>
    </header>
  );
}
