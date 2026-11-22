export function normalizeSearch(value: string): string {
  return value.normalize("NFC").toLowerCase();
}

export function searchThoughts<T extends { id: string; text: string }>(
  thoughts: T[],
  query: string,
  limit = 50,
): T[] {
  const needle = normalizeSearch(query);
  if (!needle) return thoughts.slice(0, limit);
  const seen = new Set<string>();
  const result: T[] = [];
  for (const thought of thoughts) {
    if (seen.has(thought.id)) continue;
    if (normalizeSearch(thought.text).includes(needle)) {
      seen.add(thought.id);
      result.push(thought);
      if (result.length >= limit) break;
    }
  }
  return result;
}
