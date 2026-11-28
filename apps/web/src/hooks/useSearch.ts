import { useCallback, useEffect, useState } from "react";
import type { Thought } from "@blurt/core";
import { store } from "../store.js";

export function useSearch(thoughts: Thought[]) {
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [searchResults, setSearchResults] = useState<Thought[] | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedQuery(searchQuery), 200);
    return () => window.clearTimeout(timer);
  }, [searchQuery]);

  useEffect(() => {
    if (!debouncedQuery) {
      setSearchResults(null);
      return;
    }
    void store.searchThoughts(debouncedQuery).then(setSearchResults);
  }, [debouncedQuery, thoughts]);

  const reset = useCallback(() => {
    setSearchOpen(false);
    setSearchQuery("");
    setDebouncedQuery("");
    setSearchResults(null);
  }, []);

  return { searchOpen, setSearchOpen, searchQuery, setSearchQuery, searchResults, reset };
}
