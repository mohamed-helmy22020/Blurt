import { Router, type Request, type Response } from "express";
import { z } from "zod";
import { requireAuth } from "../auth/middleware.js";
import type { ThoughtRepository } from "./repositories.js";
import type { ChangeRepository } from "../sync/repository.js";
import { emitChange } from "../sync/events.js";

const createSchema = z.object({
  id: z.string().min(1),
  text: z.string().min(1).max(10000),
  createdAt: z.string().min(1),
});

export function createThoughtsRouter(repo: ThoughtRepository, changeRepo: ChangeRepository): Router {
  const router = Router();

  router.post("/", requireAuth, async (req: Request, res: Response) => {
    const parsed = createSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: { code: "validation_error", message: "Invalid input" } });
      return;
    }
    const existing = await repo.findById(req.userId!, parsed.data.id);
    const record = await repo.create({
      id: parsed.data.id,
      userId: req.userId!,
      text: parsed.data.text,
      createdAt: parsed.data.createdAt,
    });
    if (!existing) {
      const change = await changeRepo.append(req.userId!, "thought.created", record.id, record.createdAt);
      emitChange(req.userId!, change);
    }
    res.status(201).json(record);
  });

  router.get("/", requireAuth, async (req: Request, res: Response) => {
    const cursor = typeof req.query.cursor === "string" ? req.query.cursor : undefined;
    const limitRaw = Array.isArray(req.query.limit) ? req.query.limit[0] : req.query.limit;
    const limit = Math.min(50, Math.max(1, Number(limitRaw) || 50));
    const result = await repo.list(req.userId!, cursor, limit);
    const seq = await changeRepo.getSeq(req.userId!);
    res.json({ ...result, seq });
  });

  router.get("/:id", requireAuth, async (req: Request, res: Response) => {
    const record = await repo.findById(req.userId!, String(req.params.id));
    if (!record) {
      res.status(404).json({ error: { code: "not_found", message: "Not found" } });
      return;
    }
    res.json(record);
  });

  router.delete("/:id", requireAuth, async (req: Request, res: Response) => {
    await repo.delete(req.userId!, String(req.params.id));
    const change = await changeRepo.append(req.userId!, "thought.deleted", String(req.params.id), new Date().toISOString());
    emitChange(req.userId!, change);
    res.status(204).send();
  });

  return router;
}
