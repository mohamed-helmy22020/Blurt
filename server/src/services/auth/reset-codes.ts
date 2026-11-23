import { createHash, randomBytes } from "node:crypto";

export function generateResetCode(): string {
  const n = randomBytes(3).readUIntBE(0, 3) % 1000000;
  return n.toString().padStart(6, "0");
}

export function hashResetCode(code: string): string {
  return createHash("sha256").update(code).digest("hex");
}
