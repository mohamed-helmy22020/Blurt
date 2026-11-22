import { Router, type Request, type Response } from "express";
import rateLimit from "express-rate-limit";
import { z } from "zod";
import { AuthService, AuthError } from "./service.js";
import type { UserRepository, SessionRepository } from "./repositories.js";
import { InMemoryPasswordResetRepository, type PasswordResetRepository } from "./password-reset.js";
import { ResetService } from "./reset-service.js";
import type { Mailer } from "../mail/mailer.js";
import { FakeMailer } from "../mail/mailer.js";
import { requireAuth } from "./middleware.js";
import type { ThoughtRepository } from "../thoughts/repositories.js";
import type { ChangeRepository } from "../sync/repository.js";

const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(12),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

const refreshSchema = z.object({
  refreshToken: z.string().min(1),
});

const logoutSchema = z.object({
  refreshToken: z.string().min(1),
});

const deleteAccountSchema = z.object({
  password: z.string().min(1),
});

export function createAuthRouter(
  repos: { users: UserRepository; sessions: SessionRepository },
  options?: { mailer?: Mailer | undefined; resets?: PasswordResetRepository | undefined; thoughts?: ThoughtRepository | undefined; changes?: ChangeRepository | undefined },
): Router {
  const router = Router();
  const service = new AuthService(repos.users, repos.sessions, {
    thoughts: options?.thoughts,
    changes: options?.changes,
    resets: options?.resets,
  });
  const resets = options?.resets ?? new InMemoryPasswordResetRepository();
  const mailer = options?.mailer ?? new FakeMailer();
  const resetService = new ResetService(repos.users, repos.sessions, resets, mailer);

  const ipLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 5,
    standardHeaders: true,
    legacyHeaders: false,
  });

  const accountHits = new Map<string, { count: number; reset: number }>();

  function accountRateLimit(req: Request, res: Response, next: () => void) {
    const email = (req.body?.email as string | undefined)?.trim().toLowerCase();
    // key by email when present (login/register/reset flows), otherwise by the
    // authenticated user id (account deletion) or IP as a fallback.
    const key = email ?? String((req as { userId?: string }).userId ?? req.ip ?? "unknown");
    const now = Date.now();
    const entry = accountHits.get(key);
    if (!entry || entry.reset < now) {
      accountHits.set(key, { count: 1, reset: now + 60 * 60 * 1000 });
      return next();
    }
    if (entry.count >= 10) {
      res.status(429).json({ error: { code: "rate_limited", message: "Too many attempts" } });
      return;
    }
    entry.count += 1;
    next();
  }

  router.post("/register", ipLimiter, accountRateLimit, async (req, res) => {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: { code: "validation_error", message: "Invalid input" } });
      return;
    }
    try {
      const result = await service.register(parsed.data.email, parsed.data.password, req.get("user-agent"));
      res.status(201).json(result);
    } catch (err) {
      if (err instanceof AuthError) {
        const status = err.code === "conflict" ? 409 : 400;
        res.status(status).json({ error: { code: err.code, message: err.message } });
        return;
      }
      res.status(500).json({ error: { code: "internal_error", message: "Something went wrong" } });
    }
  });

  router.post("/login", ipLimiter, accountRateLimit, async (req, res) => {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: { code: "validation_error", message: "Invalid input" } });
      return;
    }
    try {
      const result = await service.login(parsed.data.email, parsed.data.password, req.get("user-agent"));
      res.json(result);
    } catch (err) {
      if (err instanceof AuthError) {
        res.status(401).json({ error: { code: err.code, message: err.message } });
        return;
      }
      res.status(500).json({ error: { code: "internal_error", message: "Something went wrong" } });
    }
  });

  router.post("/refresh", async (req, res) => {
    const parsed = refreshSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: { code: "validation_error", message: "Invalid input" } });
      return;
    }
    try {
      const result = await service.refresh(parsed.data.refreshToken);
      res.json(result);
    } catch (err) {
      if (err instanceof AuthError) {
        const status = err.code === "reuse_detected" ? 401 : 401;
        res.status(status).json({ error: { code: err.code, message: err.message } });
        return;
      }
      res.status(500).json({ error: { code: "internal_error", message: "Something went wrong" } });
    }
  });

  router.post("/logout", async (req, res) => {
    const parsed = logoutSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: { code: "validation_error", message: "Invalid input" } });
      return;
    }
    await service.logout(parsed.data.refreshToken);
    res.status(204).send();
  });

  router.delete("/account", ipLimiter, requireAuth, accountRateLimit, async (req, res) => {
    const parsed = deleteAccountSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: { code: "validation_error", message: "Invalid input" } });
      return;
    }
    try {
      const userId = (req as { userId?: string }).userId!;
      await service.deleteAccount(userId, parsed.data.password);
      res.status(204).send();
    } catch (err) {
      if (err instanceof AuthError) {
        res.status(401).json({ error: { code: err.code, message: err.message } });
        return;
      }
      res.status(500).json({ error: { code: "internal_error", message: "Something went wrong" } });
    }
  });

  router.get("/sessions", requireAuth, async (req, res) => {
    const userId = (req as { userId?: string }).userId!;
    const sessions = await repos.sessions.listByUser(userId);
    res.json({
      sessions: sessions.map((s) => ({
        id: s.id,
        userAgent: s.userAgent ?? "unknown",
        createdAt: s.createdAt,
        expiresAt: s.expiresAt,
        revokedAt: s.revokedAt,
        lastUsedAt: s.lastUsedAt ?? s.createdAt,
      })),
    });
  });

  router.delete("/sessions/:id", requireAuth, async (req, res) => {
    const userId = (req as { userId?: string }).userId!;
    const sessions = await repos.sessions.listByUser(userId);
    const target = sessions.find((s) => s.id === req.params.id);
    if (!target) {
      res.status(404).json({ error: { code: "not_found", message: "Session not found" } });
      return;
    }
    await repos.sessions.revoke(target.id);
    res.status(204).send();
  });

  const requestResetSchema = z.object({ email: z.string().email() });
  const confirmResetSchema = z.object({
    email: z.string().email(),
    code: z.string().regex(/^\d{6}$/),
    password: z.string().min(12),
  });

  router.post("/password-reset/request", ipLimiter, accountRateLimit, async (req, res) => {
    const parsed = requestResetSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: { code: "validation_error", message: "Invalid input" } });
      return;
    }
    await resetService.request(parsed.data.email);
    res.status(200).json({ status: "ok" });
  });

  router.post("/password-reset/confirm", ipLimiter, accountRateLimit, async (req, res) => {
    const parsed = confirmResetSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: { code: "validation_error", message: "Invalid input" } });
      return;
    }
    try {
      await resetService.confirm(parsed.data.email, parsed.data.code, parsed.data.password);
      res.status(200).json({ status: "ok" });
    } catch (err) {
      if (err instanceof AuthError) {
        res.status(400).json({ error: { code: err.code, message: err.message } });
        return;
      }
      res.status(500).json({ error: { code: "internal_error", message: "Something went wrong" } });
    }
  });

  return router;
}
