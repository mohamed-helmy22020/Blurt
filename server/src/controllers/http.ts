import type { Response } from "express";
import { AuthError } from "../services/auth/auth-error.js";

export function sendValidationError(res: Response): void {
  res.status(400).json({ error: { code: "validation_error", message: "Invalid input" } });
}

export function sendError(res: Response, err: unknown, status: number): void {
  if (err instanceof AuthError) {
    res.status(status).json({ error: { code: err.code, message: err.message } });
    return;
  }
  res.status(500).json({ error: { code: "internal_error", message: "Something went wrong" } });
}
