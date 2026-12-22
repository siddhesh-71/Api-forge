import { Router } from "express";
import { clear, getById, list } from "../controllers/history.controller.js";
import { requireAuth } from "../middleware/auth.js";

const router = Router();
router.use(requireAuth);

router.get("/", list);
router.get("/:id", getById);
router.delete("/", clear);

export default router;
