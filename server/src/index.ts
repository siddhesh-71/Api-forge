import { createApp } from "./app.js";
import { ENV } from "./config/index.js";
import { connectDatabase } from "./db/connect.js";

async function start() {
  await connectDatabase();
  console.log("[apiforge] Connected to MongoDB");

  const app = createApp();
  app.listen(ENV.port, () => {
    console.log(`[apiforge] Express API server listening on http://localhost:${ENV.port}`);
  });
}

start().catch((error) => {
  console.error("[apiforge] Failed to start server:", error);
  process.exit(1);
});
