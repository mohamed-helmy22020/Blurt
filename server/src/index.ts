import { createApp } from "./app.js";
import { env } from "./config/env.js";
import { logger } from "./observability/logger.js";
import { connectMongo } from "./models/mongo.js";
import { MongoUserRepository, MongoSessionRepository } from "./models/auth/mongo.js";
import { SmtpMailer } from "./mail/mailer.js";
import { InMemoryPasswordResetRepository } from "./models/auth/reset.js";
import { MongoThoughtRepository } from "./models/thoughts/mongo.js";
import { MongoChangeRepository } from "./models/sync/mongo.js";

async function main() {
  let repos: Parameters<typeof createApp>[0] | undefined;
  if (env.MONGO_URI) {
    try {
      const { db } = await connectMongo(env.MONGO_URI);
      repos = {
        users: new MongoUserRepository(db),
        sessions: new MongoSessionRepository(db),
        thoughts: new MongoThoughtRepository(db),
        changes: new MongoChangeRepository(db),
        mailer: new SmtpMailer(),
        resets: new InMemoryPasswordResetRepository(),
      };
      logger.info("connected to mongodb");
    } catch (err) {
      logger.warn({ err }, "mongodb unavailable, using in-memory repositories");
    }
  }
  const app = createApp(repos);
  app.listen(env.PORT, () => {
    logger.info({ port: env.PORT }, "server started");
  });
}

void main();
