import { useEffect } from "react";

export function useKeyboardShortcuts(
  focusSearch: () => void,
  openSettings: () => void,
  resetSearch: () => void,
) {
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "f") {
        e.preventDefault();
        focusSearch();
      }
      if ((e.ctrlKey || e.metaKey) && e.key === ",") {
        e.preventDefault();
        openSettings();
      }
      if (e.key === "Escape") resetSearch();
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [focusSearch, openSettings, resetSearch]);
}
