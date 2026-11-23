import { Router } from "express";
import type { Repositories } from "./dependencies.js";
import { AuthService } from "../services/auth/auth-service.js";
import { ResetService } from "../services/auth/reset-service.js";
import { InMemoryPasswordResetRepository } from "../models/auth/reset.js";
import { FakeMailer } from "../mail/mailer.js";
import { createIpLimiter, createAccountRateLimit } from "../controllers/rate-limit.js";
import { createAccountController } from "../controllers/auth/account.js";
import { createSessionController } from "../controllers/auth/sessions.js";
import { createPasswordResetController } from "../controllers/auth/password-reset.js";

export function createAuthRouter(repos: Repositories): Router {
  const service = new AuthService(repos.users, repos.sessions, {
    thoughts: repos.thoughts,
    changes: repos.changes,
    resets: repos.resets,
  });
  const resetService = new ResetService(
    repos.users,
    repos.sessions,
    repos.resets ?? new InMemoryPasswordResetRepository(),
    repos.mailer ?? new FakeMailer(),
  );
  const ipLimiter = createIpLimiter();
  const accountRateLimit = createAccountRateLimit();

  const router = Router();
  router.use(createAccountController({ service, ipLimiter, accountRateLimit }));
  router.use("/sessions", createSessionController({ sessions: repos.sessions }));
  router.use("/password-reset", createPasswordResetController({ resetService, ipLimiter, accountRateLimit }));
  return router;
}
