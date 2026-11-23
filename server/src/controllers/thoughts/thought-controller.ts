import { Router, type Request, type Response } from "express";
import type { ThoughtService } from "../../services/thoughts/thought-service.js";
import { requireAuth } from "../middleware/require-auth.js";
import { sendValidationError } from "../http.js";
import { createSchema } from "./schemas.js";

function parseLimit(value: unknown): number {
  const raw = Array.isArray(value) ? value[0] : value;
  return Math.min(50, Math.max(1, Number(raw) || 50));
}

export function createThoughtController(service: ThoughtService): Router {
  const router = Router();

  router.post("/", requireAuth, async (req: Request, res: Response) => {
    const parsed = createSchema.safeParse(req.body);
    if (!parsed.success) return sendValidationError(res);
    res.status(201).json(await service.create(req.userId!, parsed.data));
  });

  router.get("/", requireAuth, async (req: Request, res: Response) => {
    const cursor = typeof req.query.cursor === "string" ? req.query.cursor : undefined;
    res.json(await service.list(req.userId!, cursor, parseLimit(req.query.limit)));
  });

  router.get("/:id", requireAuth, async (req: Request, res: Response) => {
    const record = await service.get(req.userId!, String(req.params.id));
    if (!record) {
      res.status(404).json({ error: { code: "not_found", message: "Not found" } });
      return;
    }
    res.json(record);
  });

  router.delete("/:id", requireAuth, async (req: Request, res: Response) => {
    await service.delete(req.userId!, String(req.params.id));
    res.status(204).send();
  });

  return router;
}
