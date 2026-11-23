import { useEffect } from "react";
import type { Dispatch, SetStateAction } from "react";
import { invoke } from "@tauri-apps/api/core";

type SetBoolean = Dispatch<SetStateAction<boolean>>;

export function useKeyboardShortcuts(
  isCapture: boolean,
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
      if (e.key === "Escape") {
        if (isCapture) {
          void invoke("hide_capture_window").catch(() => {});
          return;
        }
        resetSearch();
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [isCapture, setSearchOpen, setSettingsOpen, resetSearch]);
}
