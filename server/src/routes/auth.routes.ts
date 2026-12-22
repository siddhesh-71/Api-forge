import { Router } from "express";
import { getMe, login, logout, patchMe, register } from "../controllers/auth.controller.js";
import { getClientIp } from "../lib/http.js";
import { requireAuth } from "../middleware/auth.js";
import { rateLimitBy } from "../middleware/rate-limit.js";

const router = Router();
const FIFTEEN_MINUTES = 15 * 60 * 1000;

router.post("/register", rateLimitBy((req) => `register:${getClientIp(req)}`, 20, FIFTEEN_MINUTES), register);
router.post("/login", rateLimitBy((req) => `login:${getClientIp(req)}`, 30, FIFTEEN_MINUTES), login);
router.post("/logout", logout);
router.get("/me", requireAuth, getMe);
router.patch("/me", requireAuth, patchMe);

export default router;
