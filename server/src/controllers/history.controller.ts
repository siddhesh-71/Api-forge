import type { Response } from "express";
import type { AuthenticatedRequest } from "../middleware/auth.js";
import { ok } from "../lib/http.js";
import { parseId } from "../validators/common.js";
import { historyQuerySchema } from "../validators/history.schema.js";
import { clearHistory, getHistoryEntry, listHistory } from "../services/history.service.js";

export async function list(req: AuthenticatedRequest, res: Response): Promise<void> {
  const query = historyQuerySchema.parse(req.query);
  const result = await listHistory(req.user!.id, query);
  ok(res, result);
}

export async function getById(req: AuthenticatedRequest, res: Response): Promise<void> {
  const id = parseId(String(req.params.id));
  const item = await getHistoryEntry(req.user!.id, id);
  ok(res, item);
}

export async function clear(req: AuthenticatedRequest, res: Response): Promise<void> {
  const deleted = await clearHistory(req.user!.id);
  ok(res, { deleted });
}
