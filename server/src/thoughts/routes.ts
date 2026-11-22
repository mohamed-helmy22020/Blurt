import { Router, type Request, type Response } from "express";
import { z } from "zod";
import { requireAuth } from "../auth/middleware.js";
import type { ThoughtRepository } from "./repositories.js";

const createSchema = z.object({
  id: z.string().min(1),
  text: z.string().min(1).max(10000),
  createdAt: z.string().min(1),
});

export function createThoughtsRouter(repo: ThoughtRepository): Router {
  const router = Router();

  router.post("/", requireAuth, async (req: Request, res: Response) => {
    const parsed = createSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: { code: "validation_error", message: "Invalid input" } });
      return;
    }
    const record = await repo.create({
      id: parsed.data.id,
      userId: req.userId!,
      text: parsed.data.text,
      createdAt: parsed.data.createdAt,
    });
    res.status(201).json(record);
  });

  router.get("/", requireAuth, async (req: Request, res: Response) => {
    const cursor = typeof req.query.cursor === "string" ? req.query.cursor : undefined;
    const limitRaw = Array.isArray(req.query.limit) ? req.query.limit[0] : req.query.limit;
    const limit = Math.min(50, Math.max(1, Number(limitRaw) || 50));
    const result = await repo.list(req.userId!, cursor, limit);
    res.json(result);
  });

  router.delete("/:id", requireAuth, async (req: Request, res: Response) => {
    await repo.delete(req.userId!, String(req.params.id));
    res.status(204).send();
  });

  return router;
}
