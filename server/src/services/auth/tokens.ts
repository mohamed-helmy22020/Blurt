import jwt from "jsonwebtoken";
import { createHash, randomBytes } from "node:crypto";
import { env } from "../../config/env.js";

export const ACCESS_TTL = "15m";
export const REFRESH_TTL_MS = 30 * 24 * 60 * 60 * 1000;

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function newRefreshToken(): string {
  return randomBytes(48).toString("base64url");
}

export function newFamilyId(): string {
  return randomBytes(16).toString("hex");
}

export function refreshExpiry(): string {
  return new Date(Date.now() + REFRESH_TTL_MS).toISOString();
}

export function signAccessToken(userId: string, sessionId: string): string {
  return jwt.sign({ sub: userId, sid: sessionId }, env.JWT_SECRET, { expiresIn: ACCESS_TTL });
}
