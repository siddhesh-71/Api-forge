import type { Request, Response } from "express";
import { pingDatabase } from "../db/connect.js";
import { LIMITS } from "../config/index.js";

export async function health(_req: Request, res: Response): Promise<void> {
  const dbReady = await pingDatabase().catch(() => false);
  if (!dbReady) {
    res.status(503).json({ ok: false });
    return;
  }
  res.json({ ok: true });
}

export function getLimits(_req: Request, res: Response): void {
  res.json({
    success: true,
    data: {
      requestTimeoutMs: LIMITS.requestTimeoutMs,
      maxResponseBytes: LIMITS.maxResponseBytes,
      maxBodyBytes: LIMITS.maxBodyBytes,
      executionsPerMinute: LIMITS.executionsPerMinute,
    },
  });
}
