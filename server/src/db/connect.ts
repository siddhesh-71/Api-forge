import mongoose from "mongoose";
import { ENV } from "../config/index.js";

/** Connects to MongoDB using Mongoose. */
export async function connectDatabase(): Promise<void> {
  mongoose.set("strictQuery", true);
  await mongoose.connect(ENV.mongodbUri);
}

/** Verifies MongoDB connectivity for health checks. */
export async function pingDatabase(): Promise<boolean> {
  if (mongoose.connection.readyState !== 1 || !mongoose.connection.db) {
    return false;
  }
  await mongoose.connection.db.admin().ping();
  return true;
}
