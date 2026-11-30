import type { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { env } from "../../config/env.js";

type ReposWithUsers = { users: { findById(id: string): Promise<unknown | null> } };

export async function requireAuth(req: Request, res: Response, next: NextFunction): Promise<void> {
  const header = req.headers.authorization;
  if (!header || !header.startsWith("Bearer ")) {
    res.status(401).json({ error: { code: "unauthorized", message: "Missing token" } });
    return;
  }
  const token = header.slice(7);
  try {
    const payload = jwt.verify(token, env.JWT_SECRET) as { sub: string; sid?: string };
    const repos = req.app.locals.repos as ReposWithUsers | undefined;
    if (repos?.users) {
      const user = await repos.users.findById(payload.sub);
      if (!user) {
        res.status(401).json({ error: { code: "unauthorized", message: "Invalid token" } });
        return;
      }
    }
    req.userId = payload.sub;
    req.sessionId = payload.sid;
    next();
  } catch {
    res.status(401).json({ error: { code: "unauthorized", message: "Invalid token" } });
  }
}

declare module "express" {
  interface Request {
    userId?: string;
    sessionId?: string | undefined;
  }
}
