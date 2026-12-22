import mongoose from "mongoose";
import { z } from "zod";
import { HTTP_METHODS } from "../types/apiforge.js";
import { AppError } from "../lib/errors.js";
import { LIMITS } from "../config/index.js";

export const httpMethodSchema = z.enum(HTTP_METHODS);

export const keyValueSchema = z.object({
  key: z.string().max(256, "Keys must be 256 characters or fewer."),
  value: z.string().max(4096, "Values must be 4096 characters or fewer."),
  enabled: z.boolean(),
});

export const urlSchema = z
  .string()
  .trim()
  .min(1, "URL is required.")
  .max(LIMITS.maxUrlLength, "URL is too long.");

export function objectIdSchema(message = "Select a valid ID.") {
  return z.string().refine((val) => mongoose.Types.ObjectId.isValid(val), message);
}

/** Validates a route parameter that must be a valid MongoDB ObjectId. */
export function parseId(value: string): string {
  if (!mongoose.Types.ObjectId.isValid(value)) {
    throw new AppError(400, "INVALID_ID", "The provided ID is not valid.");
  }
  return value;
}
