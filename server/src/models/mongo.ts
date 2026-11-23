import { MongoClient, type Db } from "mongodb";
import { ensureIndexes } from "./auth/mongo.js";
import { ensureThoughtIndexes } from "./thoughts/mongo.js";
import { ensureSyncIndexes } from "./sync/mongo.js";

export async function connectMongo(uri: string): Promise<{ client: MongoClient; db: Db }> {
  const client = new MongoClient(uri);
  await client.connect();
  const db = client.db();
  await ensureIndexes(db);
  await ensureThoughtIndexes(db);
  await ensureSyncIndexes(db);
  return { client, db };
}
