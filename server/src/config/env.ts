import dotenv from "dotenv";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";

const __dirname = fileURLToPath(new URL(".", import.meta.url));
const repoRoot = resolve(__dirname, "../../..");
const mode = process.env.NODE_ENV ?? "development";

// Precedence: real process env > mode-specific file > base file.
// dotenv does not override variables that are already set, so load the
// highest-priority files first. This lets production use .env.production while
// development keeps using .env (or .env.development).
const envFiles = [
  resolve(repoRoot, `.env.${mode}`),
  resolve(repoRoot, ".env"),
  resolve(process.cwd(), `.env.${mode}`),
  resolve(process.cwd(), ".env"),
];
for (const file of envFiles) {
  if (existsSync(file)) dotenv.config({ path: file });
}

const schema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  PORT: z.coerce.number().default(3000),
  MONGO_URI: z.string().default("mongodb://localhost:27017/blurt"),
  JWT_SECRET: z.string().default("dev-access-secret"),
  JWT_REFRESH_SECRET: z.string().default("dev-refresh-secret"),
  SMTP_HOST: z.string().default(""),
  SMTP_PORT: z.coerce.number().default(587),
  SMTP_SECURE: z
    .string()
    .default("false")
    .transform((v) => ["true", "1", "yes"].includes(v.toLowerCase())),
  SMTP_USER: z.string().default(""),
  SMTP_PASS: z.string().default(""),
  MAIL_FROM: z.string().default(""),
  CLIENT_ORIGIN: z.string().default("http://localhost:5173"),
  API_BASE_URL: z.string().default("http://localhost:3000"),
  SENTRY_DSN: z.string().default(""),
  LOG_LEVEL: z.string().default("info"),
});

export const env = schema.parse(process.env);

export const allowedOrigins = env.CLIENT_ORIGIN.split(",")
  .map((s) => s.trim())
  .filter(Boolean);
