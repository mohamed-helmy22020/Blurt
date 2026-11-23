import * as Sentry from "@sentry/node";
import { env } from "../config/env.js";

function scrub(value: unknown, seen: WeakSet<object> = new WeakSet()): unknown {
  if (value === null || typeof value !== "object") return value;
  if (seen.has(value as object)) return value;
  seen.add(value as object);

  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i++) {
      value[i] = scrub(value[i], seen) as never;
    }
    return value;
  }

  const obj = value as Record<string, unknown>;
  for (const key of Object.keys(obj)) {
    if (key === "text") {
      obj[key] = "[Redacted]";
    } else {
      obj[key] = scrub(obj[key], seen);
    }
  }
  return obj;
}

export function initSentry(): void {
  if (!env.SENTRY_DSN) return;
  Sentry.init({
    dsn: env.SENTRY_DSN,
    environment: env.NODE_ENV,
    beforeSend(event) {
      return scrub(event) as typeof event;
    },
  });
}

export { Sentry };
