import express from "express";
import helmet from "helmet";
import cors from "cors";
import { pinoHttp } from "pino-http";
import { randomUUID } from "node:crypto";
import { allowedOrigins, env } from "./config/env.js";
import { logger } from "./observability/logger.js";
import { initSentry, Sentry } from "./observability/sentry.js";
import { createAuthRouter } from "./auth/routes.js";
import type { UserRepository, SessionRepository } from "./auth/repositories.js";
import { InMemoryUserRepository, InMemorySessionRepository } from "./auth/repositories.js";
import type { Mailer } from "./mail/mailer.js";
import type { PasswordResetRepository } from "./auth/password-reset.js";
import { createThoughtsRouter } from "./thoughts/routes.js";
import type { ThoughtRepository } from "./thoughts/repositories.js";
import { InMemoryThoughtRepository } from "./thoughts/repositories.js";
import { createSyncRouter } from "./sync/routes.js";
import type { ChangeRepository } from "./sync/repository.js";
import { InMemoryChangeRepository } from "./sync/repository.js";

initSentry();

export function createApp(repos?: {
  users: UserRepository;
  sessions: SessionRepository;
  thoughts?: ThoughtRepository;
  changes?: ChangeRepository;
  mailer?: Mailer;
  resets?: PasswordResetRepository;
}): express.Express {
  const r = repos ?? {
    users: new InMemoryUserRepository(),
    sessions: new InMemorySessionRepository(),
  };
  const thoughts = repos?.thoughts ?? new InMemoryThoughtRepository();
  const changes = repos?.changes ?? new InMemoryChangeRepository();
  const mailer = repos?.mailer;
  const resets = repos?.resets;
  const app = express();

  app.set("trust proxy", env.NODE_ENV === "production" ? 1 : "loopback");

  app.use(helmet());
  app.use(
    cors({
      origin: (origin, cb) => {
        if (!origin || allowedOrigins.includes(origin)) cb(null, true);
        else cb(null, false);
      },
      credentials: true,
    }),
  );
  app.use(express.json({ limit: "64kb" }));

  app.use(
    pinoHttp({
      logger,
      genReqId: (req) => (req.headers["x-request-id"] as string) || randomUUID(),
    }),
  );

  app.get("/health", (_req, res) => {
    res.json({ status: "ok" });
  });

  app.get("/ready", (_req, res) => {
    // MongoDB readiness would be checked here; skeleton returns ok.
    res.json({ status: "ready" });
  });

  const api = express.Router();
  api.get("/", (_req, res) => {
    res.json({ status: "ok", prefix: "/api/v1" });
  });
  app.use("/api/v1", api);
  app.use("/api/v1/auth", createAuthRouter(r, { mailer, resets, thoughts, changes }));
  app.use("/api/v1/thoughts", createThoughtsRouter(thoughts, changes));
  app.use("/api/v1/sync", createSyncRouter(changes));

  app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    logger.error({ err }, "request error");
    Sentry.captureException(err);
    res.status(500).json({ error: { code: "internal_error", message: "Something went wrong" } });
  });

  return app;
}
