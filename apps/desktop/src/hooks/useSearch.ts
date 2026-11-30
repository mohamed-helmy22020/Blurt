import { useCallback, useEffect, useRef, useState } from "react";
import type { Thought } from "@blurt/core";
import { store } from "../store.js";

export function useSearch(thoughts: Thought[]) {
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [searchResults, setSearchResults] = useState<Thought[] | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedQuery(searchQuery), 200);
    return () => window.clearTimeout(timer);
  }, [searchQuery]);

  // Re-run when the thought list changes so newly saved thoughts appear immediately.
  useEffect(() => {
    if (!debouncedQuery) {
      setSearchResults(null);
      return;
    }
    void store.searchThoughts(debouncedQuery).then(setSearchResults);
  }, [debouncedQuery, thoughts]);

  const focusSearch = useCallback(() => {
    const input = inputRef.current;
    if (!input) return;
    input.focus();
    input.select();
  }, []);

  const reset = useCallback(() => {
    setSearchQuery("");
    setDebouncedQuery("");
    setSearchResults(null);
    inputRef.current?.blur();
  }, []);

  return { searchQuery, setSearchQuery, searchResults, inputRef, focusSearch, reset };
}
