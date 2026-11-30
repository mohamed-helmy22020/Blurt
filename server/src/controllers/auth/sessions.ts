import { Router } from "express";
import type { SessionRepository } from "../../models/auth/repository.js";
import { requireAuth } from "../middleware/require-auth.js";

export type SessionControllerDeps = { sessions: SessionRepository };

export function createSessionController({ sessions }: SessionControllerDeps): Router {
  const router = Router();

  router.get("/", requireAuth, async (req, res) => {
    const userId = (req as { userId?: string }).userId!;
    const sessionId = (req as { sessionId?: string }).sessionId;
    const list = await sessions.listByUser(userId);
    res.json({
      // Revoked sessions must not reappear in the list after a reload.
      sessions: list.filter((s) => !s.revokedAt).map((s) => ({
        id: s.id,
        userAgent: s.userAgent ?? "unknown",
        createdAt: s.createdAt,
        expiresAt: s.expiresAt,
        lastUsedAt: s.lastUsedAt ?? s.createdAt,
        current: s.id === sessionId,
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
