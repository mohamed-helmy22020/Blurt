import { Router } from "express";
import type { SessionRepository } from "../../models/auth/repository.js";
import { requireAuth } from "../middleware/require-auth.js";

export type SessionControllerDeps = { sessions: SessionRepository };

export function createSessionController({ sessions }: SessionControllerDeps): Router {
  const router = Router();

  router.get("/", requireAuth, async (req, res) => {
    const userId = (req as { userId?: string }).userId!;
    const list = await sessions.listByUser(userId);
    res.json({
      sessions: list.map((s) => ({
        id: s.id,
        userAgent: s.userAgent ?? "unknown",
        createdAt: s.createdAt,
        expiresAt: s.expiresAt,
        revokedAt: s.revokedAt,
        lastUsedAt: s.lastUsedAt ?? s.createdAt,
      })),
    });
  });

  router.delete("/:id", requireAuth, async (req, res) => {
    const userId = (req as { userId?: string }).userId!;
    const list = await sessions.listByUser(userId);
    const target = list.find((s) => s.id === req.params.id);
    if (!target) {
      res.status(404).json({ error: { code: "not_found", message: "Session not found" } });
      return;
    }
    await sessions.revoke(target.id);
    res.status(204).send();
  });

  return router;
}
