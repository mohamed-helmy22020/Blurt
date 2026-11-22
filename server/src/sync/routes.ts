import { Router, type Request, type Response } from "express";
import { requireAuth } from "../auth/middleware.js";
import type { ChangeRepository } from "./repository.js";
import { changeEmitter, type ChangeEvent } from "./events.js";

export function createSyncRouter(changeRepo: ChangeRepository): Router {
  const router = Router();

  router.get("/changes", requireAuth, async (req: Request, res: Response) => {
    const since = Number(req.query.since) || 0;
    const result = await changeRepo.listSince(req.userId!, since);
    if (result.expired) {
      res.status(410).json({ error: { code: "gone", message: "cursor expired" } });
      return;
    }
    res.json({ changes: result.changes, seq: result.seq });
  });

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
      if (event.userId === userId) {
        res.write(`data: ${JSON.stringify(event.record)}\n\n`);
      }
    };
    changeEmitter.on("change", handler);
    req.on("close", () => {
      changeEmitter.off("change", handler);
    });
  });

  return router;
}
