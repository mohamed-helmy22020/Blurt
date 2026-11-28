import React from "react";
import { BRAND_TAGLINE, ThemeToggle } from "@blurt/ui";
import styles from "./AppHeader.module.css";

export type AppHeaderProps = {
  onOpenSettings: () => void;
  onLogout: () => void;
};

export function AppHeader({ onOpenSettings, onLogout }: AppHeaderProps) {
  return (
    <>
      <header className={styles.header}>
        <div className={styles.brand}>
          <img className={styles.logo} src="/logo.svg" width={44} height={44} alt="" />
          <span className={styles.name}>Blurt</span>
        </div>
        <span className={styles.tag}>{BRAND_TAGLINE}</span>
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
      <hr className={styles.rule} />
    </>
  );
}
