import type { ThoughtRecord } from "./types.js";
import type { ThoughtRepository, ThoughtInput, ThoughtPage } from "./repository.js";
import { encodeCursor, decodeCursor } from "./cursor.js";

export class InMemoryThoughtRepository implements ThoughtRepository {
  private items: ThoughtRecord[] = [];

  async create(thought: ThoughtInput): Promise<ThoughtRecord> {
    const existing = this.items.find((t) => t.id === thought.id);
    if (existing) return existing;
    const record: ThoughtRecord = {
      id: thought.id,
      userId: thought.userId,
      text: thought.text,
      createdAt: thought.createdAt,
      receivedAt: thought.receivedAt ?? new Date().toISOString(),
    };
    this.items.push(record);
    return record;
  }

  async list(userId: string, cursor?: string, limit = 50): Promise<ThoughtPage> {
    const mine = this.items
      .filter((t) => t.userId === userId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id));
    let start = 0;
    if (cursor) {
      const decoded = decodeCursor(cursor);
      if (decoded) {
        const idx = mine.findIndex((t) => t.createdAt === decoded.createdAt && t.id === decoded.id);
        start = idx >= 0 ? idx + 1 : 0;
      }
    }
    const page = mine.slice(start, start + limit);
    const last = page[page.length - 1];
    const result: ThoughtPage = { items: page };
    if (start + limit < mine.length && last) {
      result.nextCursor = encodeCursor(last.createdAt, last.id);
    }
    return result;
  }

  async delete(userId: string, id: string): Promise<void> {
    this.items = this.items.filter((t) => !(t.userId === userId && t.id === id));
  }

  async findById(userId: string, id: string): Promise<ThoughtRecord | null> {
    return this.items.find((t) => t.userId === userId && t.id === id) ?? null;
  }
  async deleteByUser(userId: string): Promise<void> {
    this.items = this.items.filter((t) => t.userId !== userId);
  }
}
