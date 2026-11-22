import type { Thought } from "./types.js";

export function formatThoughtsChronologically(thoughts: Thought[], separator: string): string {
  return [...thoughts]
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    .map((t) => t.text)
    .join(separator);
}
