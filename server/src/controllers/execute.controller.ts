import type { Response } from "express";
import type { AuthenticatedRequest } from "../middleware/auth.js";
import { ok } from "../lib/http.js";
import { executePayloadSchema } from "../validators/execute.schema.js";
import { executeRequest } from "../services/execution.service.js";

export async function execute(req: AuthenticatedRequest, res: Response): Promise<void> {
  const input = executePayloadSchema.parse(req.body);
  const result = await executeRequest(req.user!.id, input);
  ok(res, result);
}
