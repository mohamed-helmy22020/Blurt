import { useEffect } from "react";
import type { Dispatch, SetStateAction } from "react";

type SetBoolean = Dispatch<SetStateAction<boolean>>;

export function useKeyboardShortcuts(
  setSearchOpen: SetBoolean,
  setSettingsOpen: SetBoolean,
  resetSearch: () => void,
) {
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "f") {
        e.preventDefault();
        setSearchOpen(true);
      }
      if ((e.ctrlKey || e.metaKey) && e.key === ",") {
        e.preventDefault();
        setSettingsOpen(true);
      }
      if (e.key === "Escape") resetSearch();
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [setSearchOpen, setSettingsOpen, resetSearch]);
}
