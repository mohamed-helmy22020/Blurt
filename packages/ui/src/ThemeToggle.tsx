import React from "react";
import styles from "./ThemeToggle.module.css";
import { THEME_PREFERENCES, setThemePreference, useThemePreference } from "./theme-controller.js";
import type { ThemePreference } from "./theme-controller.js";

const LABELS: Record<ThemePreference, string> = {
  system: "System",
  light: "Light",
  dark: "Dark",
};

export type ThemeToggleProps = {
  className?: string | undefined;
};

export function ThemeToggle({ className }: ThemeToggleProps) {
  const preference = useThemePreference();
  const classes = [styles.wrap, className].filter(Boolean).join(" ");

  return (
    <div className={classes} role="group" aria-label="Appearance">
      {THEME_PREFERENCES.map((option) => (
        <button
          key={option}
          type="button"
          className={`${styles.option} ${preference === option ? styles.active : ""}`.trim()}
          aria-pressed={preference === option}
          onClick={() => setThemePreference(option)}
        >
          {LABELS[option]}
        </button>
      ))}
    </div>
  );
}
