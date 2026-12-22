import "dotenv/config";

function readPositiveInt(value: string | undefined, fallback: number, max: number): number {
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed <= 0) return fallback;
  return Math.min(Math.floor(parsed), max);
}

export const SESSION_COOKIE_NAME = "apiforge_session";

export const ENV = {
  port: readPositiveInt(process.env.PORT, 5000, 65535),
  mongodbUri: process.env.MONGODB_URI ?? "mongodb://127.0.0.1:27017/apiforge",
  clientOrigin: process.env.CLIENT_ORIGIN ?? "http://localhost:5173",
  cookieSecure: process.env.COOKIE_SECURE === "true",
  jwtSecret: process.env.JWT_SECRET,
} as const;

/** Execution and validation limits. Values can be tuned through environment variables. */
export const LIMITS = {
  requestTimeoutMs: readPositiveInt(process.env.REQUEST_TIMEOUT_MS, 15_000, 60_000),
  maxResponseBytes: readPositiveInt(process.env.MAX_RESPONSE_BYTES, 1_000_000, 10_000_000),
  maxUrlLength: 2048,
  maxBodyBytes: 256 * 1024,
  maxJsonPayloadBytes: 1024 * 1024,
  maxParams: 100,
  maxHeaders: 50,
  executionsPerMinute: 60,
  historyPageSize: 50,
} as const;
