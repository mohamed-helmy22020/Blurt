import { Router, type RequestHandler } from "express";
import type { ResetService } from "../../services/auth/reset-service.js";
import { AuthError } from "../../services/auth/auth-error.js";
import { sendError, sendValidationError } from "../http.js";
import { requestResetSchema, confirmResetSchema } from "./schemas.js";

export type PasswordResetControllerDeps = {
  resetService: ResetService;
  ipLimiter: RequestHandler;
  accountRateLimit: RequestHandler;
};

export function createPasswordResetController({ resetService, ipLimiter, accountRateLimit }: PasswordResetControllerDeps): Router {
  const router = Router();

  router.post("/request", ipLimiter, accountRateLimit, async (req, res) => {
    const parsed = requestResetSchema.safeParse(req.body);
    if (!parsed.success) return sendValidationError(res);
    await resetService.request(parsed.data.email);
    res.status(200).json({ status: "ok" });
  });

  router.post("/confirm", ipLimiter, accountRateLimit, async (req, res) => {
    const parsed = confirmResetSchema.safeParse(req.body);
    if (!parsed.success) return sendValidationError(res);
    try {
      await resetService.confirm(parsed.data.email, parsed.data.code, parsed.data.password);
      res.status(200).json({ status: "ok" });
    } catch (err) {
      const status = err instanceof AuthError ? 400 : 500;
      sendError(res, err, status);
    }
  });

  return router;
}
