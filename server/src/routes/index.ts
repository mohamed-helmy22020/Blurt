import { Router } from "express";
import type { Repositories } from "./dependencies.js";
import { createAuthRouter } from "./auth.js";
import { createThoughtsRouter } from "./thoughts.js";
import { createSyncRouter } from "./sync.js";

export function createApiRouter(repos: Repositories): Router {
  const router = Router();
  router.get("/", (_req, res) => res.json({ status: "ok", prefix: "/api/v1" }));
  router.use("/auth", createAuthRouter(repos));
  router.use("/thoughts", createThoughtsRouter(repos));
  router.use("/sync", createSyncRouter(repos));
  return router;
}
