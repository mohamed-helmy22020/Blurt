import { randomBytes } from "node:crypto";

export type ResetRecord = {
  id: string;
  userId: string;
  codeHash: string;
  createdAt: string;
  expiresAt: string;
  attempts: number;
  usedAt?: string;
};

export interface PasswordResetRepository {
  create(record: Omit<ResetRecord, "id">): Promise<ResetRecord>;
  findActive(userId: string): Promise<ResetRecord | null>;
  incrementAttempts(id: string): Promise<void>;
  markUsed(id: string): Promise<void>;
  deleteByUser(userId: string): Promise<void>;
}

export class InMemoryPasswordResetRepository implements PasswordResetRepository {
  private records: ResetRecord[] = [];

  async create(record: Omit<ResetRecord, "id">): Promise<ResetRecord> {
    const r: ResetRecord = { id: randomBytes(8).toString("hex"), ...record };
    this.records.push(r);
    return r;
  }

  async findActive(userId: string): Promise<ResetRecord | null> {
    const now = Date.now();
    return (
      this.records.find(
        (r) => r.userId === userId && !r.usedAt && new Date(r.expiresAt).getTime() > now,
      ) ?? null
    );
  }

  async incrementAttempts(id: string): Promise<void> {
    const r = this.records.find((x) => x.id === id);
    if (r) r.attempts += 1;
  }

  async markUsed(id: string): Promise<void> {
    const r = this.records.find((x) => x.id === id);
    if (r) r.usedAt = new Date().toISOString();
  }
  async deleteByUser(userId: string): Promise<void> {
    this.records = this.records.filter((r) => r.userId !== userId);
  }
}
