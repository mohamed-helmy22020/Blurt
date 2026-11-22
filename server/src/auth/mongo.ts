import { randomUUID } from "node:crypto";
import { MongoClient, type Db } from "mongodb";
import type { UserRepository, SessionRepository } from "./repositories.js";
import type { UserRecord, SessionRecord } from "./types.js";
import { ensureThoughtIndexes } from "../thoughts/mongo.js";
import { ensureSyncIndexes } from "../sync/mongo.js";

export async function connectMongo(uri: string): Promise<{ client: MongoClient; db: Db }> {
  const client = new MongoClient(uri);
  await client.connect();
  const db = client.db();
  await ensureIndexes(db);
  await ensureThoughtIndexes(db);
  await ensureSyncIndexes(db);
  return { client, db };
}

export async function ensureIndexes(db: Db): Promise<void> {
  await db.collection("users").createIndex({ email: 1 }, { unique: true });
  await db.collection("sessions").createIndex({ userId: 1 });
  await db.collection("sessions").createIndex({ refreshTokenHash: 1 }, { unique: true });
}

export class MongoUserRepository implements UserRepository {
  constructor(private readonly db: Db) {}
  async findByEmail(email: string): Promise<UserRecord | null> {
    return (await this.db.collection<UserRecord>("users").findOne({ email })) ?? null;
  }
  async findById(id: string): Promise<UserRecord | null> {
    return (await this.db.collection<UserRecord>("users").findOne({ id })) ?? null;
  }
  async create(user: Omit<UserRecord, "id">): Promise<UserRecord> {
    const record: UserRecord = { id: randomUUID(), ...user };
    await this.db.collection<UserRecord>("users").insertOne(record);
    return record;
  }
  async updatePassword(id: string, passwordHash: string): Promise<void> {
    await this.db.collection("users").updateOne({ id }, { $set: { passwordHash } });
  }
  async delete(id: string): Promise<void> {
    await this.db.collection("users").deleteOne({ id });
  }
}

export class MongoSessionRepository implements SessionRepository {
  constructor(private readonly db: Db) {}
  async create(session: Omit<SessionRecord, "id">): Promise<SessionRecord> {
    const record: SessionRecord = { id: randomUUID(), ...session };
    await this.db.collection<SessionRecord>("sessions").insertOne(record);
    return record;
  }
  async findByTokenHash(hash: string): Promise<SessionRecord | null> {
    return (await this.db.collection<SessionRecord>("sessions").findOne({ refreshTokenHash: hash })) ?? null;
  }
  async revoke(id: string, reason?: "rotation" | "revoked"): Promise<void> {
    await this.db.collection("sessions").updateOne(
      { id },
      { $set: { revokedAt: new Date().toISOString(), revokedReason: reason ?? "revoked" } },
    );
  }
  async revokeFamily(familyId: string): Promise<void> {
    await this.db
      .collection("sessions")
      .updateMany({ familyId, revokedAt: { $exists: false } }, { $set: { revokedAt: new Date().toISOString() } });
  }
  async listByUser(userId: string): Promise<SessionRecord[]> {
    return (await this.db.collection<SessionRecord>("sessions").find({ userId }).toArray()) ?? [];
  }
  async deleteByUser(userId: string): Promise<void> {
    await this.db.collection("sessions").deleteMany({ userId });
  }
}
