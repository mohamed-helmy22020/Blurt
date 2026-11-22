import { type Db } from "mongodb";
import { decodeCursor, encodeCursor } from "./cursor.js";
import type { ThoughtRepository } from "./repositories.js";
import type { ThoughtRecord } from "./types.js";

export async function ensureThoughtIndexes(db: Db): Promise<void> {
  await db.collection("thoughts").createIndex({ id: 1 }, { unique: true });
  await db.collection("thoughts").createIndex({ userId: 1, createdAt: -1, id: -1 });
}

export class MongoThoughtRepository implements ThoughtRepository {
  constructor(private readonly db: Db) {}

  async create(thought: Omit<ThoughtRecord, "receivedAt"> & { receivedAt?: string }): Promise<ThoughtRecord> {
    const record: ThoughtRecord = {
      id: thought.id,
      userId: thought.userId,
      text: thought.text,
      createdAt: thought.createdAt,
      receivedAt: thought.receivedAt ?? new Date().toISOString(),
    };
    try {
      await this.db.collection<ThoughtRecord>("thoughts").insertOne(record);
    } catch (err: unknown) {
      if ((err as { code?: number })?.code === 11000) {
        const existing = await this.db.collection<ThoughtRecord>("thoughts").findOne({ id: thought.id });
        if (existing) return existing;
      }
      throw err;
    }
    return record;
  }

  async list(userId: string, cursor?: string, limit = 50): Promise<{ items: ThoughtRecord[]; nextCursor?: string }> {
    const filter: Record<string, unknown> = { userId };
    if (cursor) {
      const decoded = decodeCursor(cursor);
      if (decoded) {
        filter.$or = [
          { createdAt: { $lt: decoded.createdAt } },
          { createdAt: decoded.createdAt, id: { $lt: decoded.id } },
        ];
      }
    }
    const items = await this.db
      .collection<ThoughtRecord>("thoughts")
      .find(filter)
      .sort({ createdAt: -1, id: -1 })
      .limit(limit + 1)
      .toArray();
    const page = items.slice(0, limit);
    const hasMore = items.length > limit;
    const last = page[page.length - 1];
    const result: { items: ThoughtRecord[]; nextCursor?: string } = { items: page };
    if (hasMore && last) {
      result.nextCursor = encodeCursor(last.createdAt, last.id);
    }
    return result;
  }

  async delete(userId: string, id: string): Promise<void> {
    await this.db.collection("thoughts").deleteOne({ userId, id });
  }

  async findById(userId: string, id: string): Promise<ThoughtRecord | null> {
    return (await this.db.collection<ThoughtRecord>("thoughts").findOne({ userId, id })) ?? null;
  }
  async deleteByUser(userId: string): Promise<void> {
    await this.db.collection<ThoughtRecord>("thoughts").deleteMany({ userId });
  }
}
