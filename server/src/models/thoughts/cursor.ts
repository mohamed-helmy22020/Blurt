export function encodeCursor(createdAt: string, id: string): string {
  return Buffer.from(`${createdAt}|${id}`).toString("base64");
}

export function decodeCursor(cursor: string): { createdAt: string; id: string } | null {
  try {
    const parts = Buffer.from(cursor, "base64").toString("utf8").split("|");
    if (parts.length !== 2) return null;
    return { createdAt: parts[0]!, id: parts[1]! };
  } catch {
    return null;
  }
}
