import { useSyncExternalStore } from "react";
import {
  THEME_STORAGE_KEY,
  isThemePreference,
  readThemePreference,
  writeThemePreference,
} from "./theme-storage.js";
import type { ThemePreference } from "./theme-storage.js";

export { THEME_PREFERENCES, readThemePreference as getThemePreference } from "./theme-storage.js";
export type { ThemePreference } from "./theme-storage.js";

const CHANGE_EVENT = "blurt:themechange";

function prefersDark(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-color-scheme: dark)").matches
  );
}

export function resolveTheme(preference: ThemePreference): "light" | "dark" {
  if (preference === "system") return prefersDark() ? "dark" : "light";
  return preference;
}

function applyPreference(preference: ThemePreference): void {
  if (typeof document === "undefined") return;
  const theme = resolveTheme(preference);
  document.documentElement.setAttribute("data-theme", theme);
  const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  const paper = getComputedStyle(document.documentElement).getPropertyValue("--blurt-paper").trim();
  if (meta && paper) meta.content = paper;
}

export function setThemePreference(preference: ThemePreference): void {
  if (!isThemePreference(preference)) return;
  writeThemePreference(preference);
  applyPreference(preference);
  if (typeof window !== "undefined") window.dispatchEvent(new Event(CHANGE_EVENT));
}

function subscribe(listener: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  window.addEventListener(CHANGE_EVENT, listener);
  return () => window.removeEventListener(CHANGE_EVENT, listener);
}

function getServerSnapshot(): ThemePreference {
  return "system";
}

export function useThemePreference(): ThemePreference {
  return useSyncExternalStore(subscribe, readThemePreference, getServerSnapshot);
}

// Keep every window in sync: another window changing storage, or the OS
// switching appearance while the preference is "system".
if (typeof window !== "undefined") {
  window.addEventListener("storage", (event) => {
    if (event.key !== THEME_STORAGE_KEY) return;
    applyPreference(readThemePreference());
    window.dispatchEvent(new Event(CHANGE_EVENT));
  });

  window.matchMedia?.("(prefers-color-scheme: dark)")?.addEventListener?.("change", () => {
    if (readThemePreference() !== "system") return;
    applyPreference("system");
    window.dispatchEvent(new Event(CHANGE_EVENT));
  });

  applyPreference(readThemePreference());
}
