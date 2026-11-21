import pino from "pino";
import { env } from "../config/env.js";

export const logger = pino({
  level: env.LOG_LEVEL,
  redact: {
    paths: [
      "req.headers.authorization",
      "req.body.text",
      "body.text",
      "**.text",
      "password",
      "token",
      "secret",
    ],
    censor: "[Redacted]",
  },
  formatters: {
    level: (label) => ({ level: label }),
  },
});
