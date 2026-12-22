import { Router } from "express";
import { LIMITS } from "../config/index.js";
import { execute } from "../controllers/execute.controller.js";
import { requireAuth, type AuthenticatedRequest } from "../middleware/auth.js";
import { rateLimitBy } from "../middleware/rate-limit.js";

const router = Router();

router.post(
  "/",
  requireAuth,
  rateLimitBy((req) => `execute:${(req as AuthenticatedRequest).user!.id}`, LIMITS.executionsPerMinute, 60_000),
  execute,
);

export default router;
