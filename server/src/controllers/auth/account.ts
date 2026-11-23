import { Router, type RequestHandler } from "express";
import type { AuthService } from "../../services/auth/auth-service.js";
import { AuthError } from "../../services/auth/auth-error.js";
import { requireAuth } from "../middleware/require-auth.js";
import { sendError, sendValidationError } from "../http.js";
import { registerSchema, loginSchema, refreshSchema, logoutSchema, deleteAccountSchema } from "./schemas.js";

export type AccountControllerDeps = {
  service: AuthService;
  ipLimiter: RequestHandler;
  accountRateLimit: RequestHandler;
};

export function createAccountController({ service, ipLimiter, accountRateLimit }: AccountControllerDeps): Router {
  const router = Router();

  router.post("/register", ipLimiter, accountRateLimit, async (req, res) => {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) return sendValidationError(res);
    try {
      const result = await service.register(parsed.data.email, parsed.data.password, req.get("user-agent"));
      res.status(201).json(result);
    } catch (err) {
      const status = err instanceof AuthError && err.code === "conflict" ? 409 : 400;
      sendError(res, err, status);
    }
  });

  router.post("/login", ipLimiter, accountRateLimit, async (req, res) => {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) return sendValidationError(res);
    try {
      res.json(await service.login(parsed.data.email, parsed.data.password, req.get("user-agent")));
    } catch (err) {
      sendError(res, err, 401);
    }
  });

  router.post("/refresh", async (req, res) => {
    const parsed = refreshSchema.safeParse(req.body);
    if (!parsed.success) return sendValidationError(res);
    try {
      res.json(await service.refresh(parsed.data.refreshToken));
    } catch (err) {
      sendError(res, err, 401);
    }
  });

  router.post("/logout", async (req, res) => {
    const parsed = logoutSchema.safeParse(req.body);
    if (!parsed.success) return sendValidationError(res);
    await service.logout(parsed.data.refreshToken);
    res.status(204).send();
  });

  router.delete("/account", ipLimiter, requireAuth, accountRateLimit, async (req, res) => {
    const parsed = deleteAccountSchema.safeParse(req.body);
    if (!parsed.success) return sendValidationError(res);
    try {
      await service.deleteAccount((req as { userId?: string }).userId!, parsed.data.password);
      res.status(204).send();
    } catch (err) {
      sendError(res, err, 401);
    }
  });

  return router;
}
