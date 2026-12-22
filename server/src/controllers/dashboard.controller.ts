import type { Response } from "express";
import type { AuthenticatedRequest } from "../middleware/auth.js";
import { ok } from "../lib/http.js";
import { getDashboardStats } from "../services/dashboard.service.js";

export async function getStats(req: AuthenticatedRequest, res: Response): Promise<void> {
  const stats = await getDashboardStats(req.user!.id);
  ok(res, stats);
}
