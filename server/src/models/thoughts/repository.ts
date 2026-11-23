import type { ThoughtRecord } from "./types.js";

export type ThoughtInput = Omit<ThoughtRecord, "receivedAt"> & { receivedAt?: string };
export type ThoughtPage = { items: ThoughtRecord[]; nextCursor?: string };

export interface ThoughtRepository {
  create(thought: ThoughtInput): Promise<ThoughtRecord>;
  list(userId: string, cursor?: string, limit?: number): Promise<ThoughtPage>;
  delete(userId: string, id: string): Promise<void>;
  findById(userId: string, id: string): Promise<ThoughtRecord | null>;
  deleteByUser(userId: string): Promise<void>;
}
