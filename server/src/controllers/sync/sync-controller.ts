import { Router, type Request, type Response } from "express";
import type { ChangeRepository } from "../../models/sync/repository.js";
import { changeEmitter, type ChangeEvent } from "../../models/sync/events.js";
import { requireAuth } from "../middleware/require-auth.js";

export function createSyncController(changes: ChangeRepository): Router {
  const router = Router();

  router.get("/changes", requireAuth, async (req: Request, res: Response) => {
    const since = Number(req.query.since) || 0;
    const result = await changes.listSince(req.userId!, since);
    if (result.expired) {
      res.status(410).json({ error: { code: "gone", message: "cursor expired" } });
      return;
    }
    res.json({ changes: result.changes, seq: result.seq });
  });

  // SSE clients may pass the token as a query parameter.
  router.get("/events", (req: Request, res: Response, next) => {
    if (!req.headers.authorization && typeof req.query.token === "string") {
      req.headers.authorization = `Bearer ${req.query.token}`;
    }
    requireAuth(req, res, next);
  }, (req: Request, res: Response) => {
    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");
    const userId = req.userId!;
    const handler = (event: ChangeEvent) => {
      if (event.userId === userId) res.write(`data: ${JSON.stringify(event.record)}\n\n`);
    };
    changeEmitter.on("change", handler);
    req.on("close", () => changeEmitter.off("change", handler));
  });

  return router;
}
