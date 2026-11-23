import type { Router } from "express";
import type { Repositories } from "./dependencies.js";
import { createSyncController } from "../controllers/sync/sync-controller.js";

export function createSyncRouter(repos: Repositories): Router {
  return createSyncController(repos.changes);
}
