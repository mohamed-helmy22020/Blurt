import express from "express";
import helmet from "helmet";
import cors from "cors";
import { pinoHttp } from "pino-http";
import { randomUUID } from "node:crypto";
import { allowedOrigins } from "./config/env.js";
import { logger } from "./observability/logger.js";
import { initSentry, Sentry } from "./observability/sentry.js";
import { createAuthRouter } from "./auth/routes.js";
import type { UserRepository, SessionRepository } from "./auth/repositories.js";
import { InMemoryUserRepository, InMemorySessionRepository } from "./auth/repositories.js";

initSentry();

export function createApp(repos?: {
  users: UserRepository;
  sessions: SessionRepository;
}): express.Express {
  const r = repos ?? {
    users: new InMemoryUserRepository(),
    sessions: new InMemorySessionRepository(),
  };
  const app = express();

  app.set("trust proxy", true);

  app.use(helmet());
  app.use(
    cors({
      origin: (origin, cb) => {
        if (!origin || allowedOrigins.includes(origin)) cb(null, true);
        else cb(new Error("Not allowed by CORS"));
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
  app.use("/api/v1/auth", createAuthRouter(r));

  app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    logger.error({ err }, "request error");
    Sentry.captureException(err);
    res.status(500).json({ error: { code: "internal_error", message: "Something went wrong" } });
  });

  return app;
}
