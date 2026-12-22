import { Router } from "express";
import { getLimits, health } from "../controllers/health.controller.js";
import authRoutes from "./auth.routes.js";
import collectionRoutes from "./collection.routes.js";
import dashboardRoutes from "./dashboard.routes.js";
import executeRoutes from "./execute.routes.js";
import historyRoutes from "./history.routes.js";
import requestRoutes from "./request.routes.js";

const router = Router();

router.get("/health", health);
router.get("/limits", getLimits);
router.use("/auth", authRoutes);
router.use("/collections", collectionRoutes);
router.use("/requests", requestRoutes);
router.use("/history", historyRoutes);
router.use("/dashboard", dashboardRoutes);
router.use("/execute", executeRoutes);

export default router;
