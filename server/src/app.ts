import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import { ENV, LIMITS } from "./config/index.js";
import { failure } from "./lib/http.js";
import { errorHandler } from "./middleware/error-handler.js";
import apiRoutes from "./routes/index.js";

export function createApp() {
  const app = express();

  app.use(
    cors({
      origin: ENV.clientOrigin,
      credentials: true,
    }),
  );
  app.use(cookieParser());
  app.use(express.json({ limit: LIMITS.maxJsonPayloadBytes }));

  app.use("/api", apiRoutes);

  app.use("/api", (_req, res) => {
    failure(res, 404, "NOT_FOUND", "API endpoint not found.");
  });

  app.use(errorHandler);
  return app;
}
