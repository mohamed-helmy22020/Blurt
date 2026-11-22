/* eslint-disable @typescript-eslint/no-explicit-any */
import { type Db } from "mongodb";
import type { ChangeRepository } from "./repository.js";
import type { ChangeRecord } from "./types.js";

const RETENTION_MS = 90 * 24 * 60 * 60 * 1000;

export async function ensureSyncIndexes(db: Db): Promise<void> {
  await db.collection<any>("changes").createIndex({ userId: 1, seq: 1 });
}

export class MongoChangeRepository implements ChangeRepository {
  constructor(private readonly db: Db) {}

  async append(userId: string, type: ChangeRecord["type"], thoughtId: string, _createdAt: string): Promise<ChangeRecord> {
    const counter = await this.db.collection<any>("counters").findOneAndUpdate(
      { _id: userId },
      { $inc: { seq: 1 } },
      { upsert: true, returnDocument: "after" },
    );
    const seq = (counter as any)?.seq ?? (counter as any)?.value?.seq ?? 1;
    const record: ChangeRecord = { seq, type, thoughtId, createdAt: new Date().toISOString() };
    await this.db.collection<any>("changes").insertOne({ ...record, userId } as any);
    return record;
  }

  async listSince(userId: string, since: number): Promise<{ changes: ChangeRecord[]; seq: number; expired: boolean }> {
    const seqDoc = await this.db.collection<any>("counters").findOne({ _id: userId });
    const seq = (seqDoc as any)?.seq ?? 0;
    const cutoff = new Date(Date.now() - RETENTION_MS);
    const retained = await this.db
      .collection<any>("changes")
      .find({ userId, createdAt: { $gte: cutoff.toISOString() } })
      .sort({ seq: 1 })
      .toArray();
    const oldest = retained.length ? retained[0].seq : null;
    const expired = since > 0 && (retained.length === 0 || (oldest !== null && since < oldest));
    const changes = retained.filter((c) => c.seq > since).map((c) => ({
      seq: c.seq,
      type: c.type,
      thoughtId: c.thoughtId,
      createdAt: c.createdAt,
    }));
    return { changes, seq, expired };
  }

  async getSeq(userId: string): Promise<number> {
    const doc = await this.db.collection<any>("counters").findOne({ _id: userId });
    return (doc as any)?.seq ?? 0;
  }
  async deleteByUser(userId: string): Promise<void> {
    await this.db.collection<any>("changes").deleteMany({ userId });
    await this.db.collection<any>("counters").deleteOne({ _id: userId });
  }
}
