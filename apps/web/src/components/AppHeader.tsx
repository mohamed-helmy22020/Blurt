import React from "react";
import { Link } from "react-router-dom";
import { BRAND_TAGLINE, ThemeToggle } from "@blurt/ui";
import { ROUTES } from "../routes.js";
import styles from "./AppHeader.module.css";

export type AppHeaderProps = {
  onOpenSettings: () => void;
  onLogout: () => void;
};

export function AppHeader({ onOpenSettings, onLogout }: AppHeaderProps) {
  return (
    <>
      <header className={styles.header}>
        <Link className={styles.brand} to={ROUTES.thoughts} aria-label="Blurt home">
          <img className={styles.logo} src="/logo.svg" width={44} height={44} alt="" />
          <span className={styles.name}>Blurt</span>
        </Link>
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
