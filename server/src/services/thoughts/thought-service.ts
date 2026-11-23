import type { ThoughtRecord } from "../../models/thoughts/types.js";
import type { ThoughtRepository, ThoughtInput, ThoughtPage } from "../../models/thoughts/repository.js";
import type { ChangeRepository } from "../../models/sync/repository.js";
import { emitChange } from "../../models/sync/events.js";

export type ThoughtList = ThoughtPage & { seq: number };

export class ThoughtService {
  constructor(
    private readonly thoughts: ThoughtRepository,
    private readonly changes: ChangeRepository,
  ) {}

  async create(userId: string, input: Omit<ThoughtInput, "userId">): Promise<ThoughtRecord> {
    const existing = await this.thoughts.findById(userId, input.id);
    const record = await this.thoughts.create({ ...input, userId });
    if (!existing) {
      const change = await this.changes.append(userId, "thought.created", record.id, record.createdAt);
      emitChange(userId, change);
    }
    return record;
  }

  async list(userId: string, cursor?: string, limit?: number): Promise<ThoughtList> {
    const page = await this.thoughts.list(userId, cursor, limit);
    const seq = await this.changes.getSeq(userId);
    return { ...page, seq };
  }

  async get(userId: string, id: string): Promise<ThoughtRecord | null> {
    return this.thoughts.findById(userId, id);
  }

  async delete(userId: string, id: string): Promise<void> {
    await this.thoughts.delete(userId, id);
    const change = await this.changes.append(userId, "thought.deleted", id, new Date().toISOString());
    emitChange(userId, change);
  }
}
