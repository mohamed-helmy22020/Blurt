import express from "express";
import helmet from "helmet";
import cors from "cors";
import { pinoHttp } from "pino-http";
import { randomUUID } from "node:crypto";
import { allowedOrigins, env } from "./config/env.js";
import { logger } from "./observability/logger.js";
import { initSentry, Sentry } from "./observability/sentry.js";
import { createApiRouter } from "./routes/index.js";
import type { Repositories } from "./routes/dependencies.js";
import { InMemoryUserRepository, InMemorySessionRepository } from "./models/auth/in-memory.js";
import { InMemoryThoughtRepository } from "./models/thoughts/in-memory.js";
import { InMemoryChangeRepository } from "./models/sync/in-memory.js";

initSentry();

type AppRepositories = Pick<Repositories, "users" | "sessions"> & Partial<Omit<Repositories, "users" | "sessions">>;

export function createApp(repos?: AppRepositories): express.Express {
  const selected: Repositories = {
    users: repos?.users ?? new InMemoryUserRepository(),
    sessions: repos?.sessions ?? new InMemorySessionRepository(),
    thoughts: repos?.thoughts ?? new InMemoryThoughtRepository(),
    changes: repos?.changes ?? new InMemoryChangeRepository(),
    mailer: repos?.mailer,
    resets: repos?.resets,
  };
  const app = express();
  app.locals.repos = selected;

  app.set("trust proxy", env.NODE_ENV === "production" ? 1 : "loopback");
  app.use(helmet());
  app.use(cors({
    origin: (origin, cb) => {
      if (!origin || allowedOrigins.includes(origin)) cb(null, true);
      else cb(null, false);
    },
    credentials: true,
  }));
  app.use(express.json({ limit: "64kb" }));
  app.use(pinoHttp({
    logger,
    genReqId: (req) => (req.headers["x-request-id"] as string) || randomUUID(),
  }));

  app.get("/health", (_req, res) => res.json({ status: "ok" }));
  app.get("/ready", (_req, res) => res.json({ status: "ready" }));
  app.use("/api/v1", createApiRouter(selected));

  app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    logger.error({ err }, "request error");
    Sentry.captureException(err);
    res.status(500).json({ error: { code: "internal_error", message: "Something went wrong" } });
  });

  return app;
}
