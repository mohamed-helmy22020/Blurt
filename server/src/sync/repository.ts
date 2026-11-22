import type { ChangeRecord } from "./types.js";

const RETENTION_MS = 90 * 24 * 60 * 60 * 1000;

export interface ChangeRepository {
  append(userId: string, type: ChangeRecord["type"], thoughtId: string, createdAt: string): Promise<ChangeRecord>;
  listSince(userId: string, since: number): Promise<{ changes: ChangeRecord[]; seq: number; expired: boolean }>;
  getSeq(userId: string): Promise<number>;
  deleteByUser(userId: string): Promise<void>;
}

export class InMemoryChangeRepository implements ChangeRepository {
  private changes = new Map<string, ChangeRecord[]>();
  private seqs = new Map<string, number>();

  async append(userId: string, type: ChangeRecord["type"], thoughtId: string, _createdAt: string): Promise<ChangeRecord> {
    const seq = (this.seqs.get(userId) ?? 0) + 1;
    this.seqs.set(userId, seq);
    const record: ChangeRecord = { seq, type, thoughtId, createdAt: new Date().toISOString() };
    const list = this.changes.get(userId) ?? [];
    list.push(record);
    // prune older than retention
    const cutoff = Date.now() - RETENTION_MS;
    const retained = list.filter((c) => new Date(c.createdAt).getTime() >= cutoff);
    this.changes.set(userId, retained);
    return record;
  }

  async listSince(userId: string, since: number): Promise<{ changes: ChangeRecord[]; seq: number; expired: boolean }> {
    const list = this.changes.get(userId) ?? [];
    const seq = this.seqs.get(userId) ?? 0;
    const cutoff = Date.now() - RETENTION_MS;
    const retained = list.filter((c) => new Date(c.createdAt).getTime() >= cutoff);
    this.changes.set(userId, retained);
    const oldest = retained.length ? retained[0]!.seq : null;
    // expired if since is older than the retained window
    const expired =
      since > 0 && (retained.length === 0 || (oldest !== null && since < oldest));
    const changes = retained.filter((c) => c.seq > since);
    return { changes, seq, expired };
  }

  async getSeq(userId: string): Promise<number> {
    return this.seqs.get(userId) ?? 0;
  }
  async deleteByUser(userId: string): Promise<void> {
    this.changes.delete(userId);
    this.seqs.delete(userId);
  }
}
