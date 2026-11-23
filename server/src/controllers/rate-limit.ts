import rateLimit from "express-rate-limit";
import type { RequestHandler } from "express";
import { env } from "../config/env.js";

const IP_WINDOW_MS = 60 * 1000;
const IP_MAX = 5;
const ACCOUNT_WINDOW_MS = 60 * 60 * 1000;
const ACCOUNT_MAX = 10;

const noop: RequestHandler = (_req, _res, next) => next();

export function createIpLimiter(): RequestHandler {
  if (env.NODE_ENV === "production") return noop;
  return rateLimit({
    windowMs: IP_WINDOW_MS,
    max: IP_MAX,
    standardHeaders: true,
    legacyHeaders: false,
  });
}

// Key by email when present (login/register/reset), otherwise by authenticated
// user id (account deletion) or IP as a fallback.
export function createAccountRateLimit(): RequestHandler {
  if (env.NODE_ENV === "production") return noop;
  const hits = new Map<string, { count: number; reset: number }>();
  return (req, res, next) => {
    const email = (req.body?.email as string | undefined)?.trim().toLowerCase();
    const key = email ?? String((req as { userId?: string }).userId ?? req.ip ?? "unknown");
    const now = Date.now();
    const entry = hits.get(key);
    if (!entry || entry.reset < now) {
      hits.set(key, { count: 1, reset: now + ACCOUNT_WINDOW_MS });
      next();
      return;
    }
    if (entry.count >= ACCOUNT_MAX) {
      res.status(429).json({ error: { code: "rate_limited", message: "Too many attempts" } });
      return;
    }
    entry.count += 1;
    next();
  };
}
