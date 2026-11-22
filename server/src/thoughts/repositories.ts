import type { ThoughtRecord } from "./types.js";
import { encodeCursor, decodeCursor } from "./cursor.js";

export interface ThoughtRepository {
  create(thought: Omit<ThoughtRecord, "receivedAt"> & { receivedAt?: string }): Promise<ThoughtRecord>;
  list(userId: string, cursor?: string, limit?: number): Promise<{ items: ThoughtRecord[]; nextCursor?: string }>;
  delete(userId: string, id: string): Promise<void>;
  findById(userId: string, id: string): Promise<ThoughtRecord | null>;
  deleteByUser(userId: string): Promise<void>;
}

export class InMemoryThoughtRepository implements ThoughtRepository {
  private items: ThoughtRecord[] = [];

  async create(thought: Omit<ThoughtRecord, "receivedAt"> & { receivedAt?: string }): Promise<ThoughtRecord> {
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

  async list(userId: string, cursor?: string, limit = 50): Promise<{ items: ThoughtRecord[]; nextCursor?: string }> {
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
    const result: { items: ThoughtRecord[]; nextCursor?: string } = { items: page };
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
