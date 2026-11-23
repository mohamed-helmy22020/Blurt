import type { Router } from "express";
import type { Repositories } from "./dependencies.js";
import { ThoughtService } from "../services/thoughts/thought-service.js";
import { createThoughtController } from "../controllers/thoughts/thought-controller.js";

export function createThoughtsRouter(repos: Repositories): Router {
  return createThoughtController(new ThoughtService(repos.thoughts, repos.changes));
}
