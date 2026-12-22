import type { NextFunction, Request, Response } from "express";
import { AppError } from "../lib/errors.js";

interface Bucket {
  count: number;
  resetAt: number;
}

// In-memory fixed-window limiter. Suitable for a single server process.
const buckets = new Map<string, Bucket>();
const MAX_TRACKED_KEYS = 5_000;

export function enforceRateLimit(key: string, limit: number, windowMs: number): void {
  const now = Date.now();

  if (buckets.size > MAX_TRACKED_KEYS) {
    for (const [storedKey, bucket] of buckets) {
      if (bucket.resetAt <= now) buckets.delete(storedKey);
    }
  }

  const bucket = buckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return;
  }

  bucket.count += 1;
  if (bucket.count > limit) {
    throw new AppError(429, "RATE_LIMITED", "Too many requests. Please wait a moment and try again.");
  }
}

export function rateLimitBy(keyFn: (req: Request) => string, limit: number, windowMs: number) {
  return (req: Request, _res: Response, next: NextFunction) => {
    enforceRateLimit(keyFn(req), limit, windowMs);
    next();
  };
}
