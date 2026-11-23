import type { ChangeRecord } from "./types.js";

export type ChangePage = { changes: ChangeRecord[]; seq: number; expired: boolean };

export interface ChangeRepository {
  append(userId: string, type: ChangeRecord["type"], thoughtId: string, createdAt: string): Promise<ChangeRecord>;
  listSince(userId: string, since: number): Promise<ChangePage>;
  getSeq(userId: string): Promise<number>;
  deleteByUser(userId: string): Promise<void>;
}
