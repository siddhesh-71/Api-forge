import type { NextFunction, Request, Response } from "express";
import { ZodError } from "zod";
import { AppError, describeError } from "../lib/errors.js";
import { failure } from "../lib/http.js";

const MONGO_UNAVAILABLE_NAMES = new Set(["MongoNetworkError", "MongoServerSelectionError", "MongoTimeoutError"]);

function getNumericCode(error: unknown): number | undefined {
  if (error && typeof error === "object" && "code" in error && typeof error.code === "number") {
    return error.code;
  }
  return undefined;
}

/** Centralized Express error handler mapping known errors to stable JSON envelopes. */
export function errorHandler(error: unknown, _req: Request, res: Response, _next: NextFunction): Response {
  if (error instanceof AppError) {
    return failure(res, error.status, error.code, error.message, error.details);
  }
  if (error instanceof ZodError) {
    const issues = error.issues.map((issue) => ({
      field: issue.path.join("."),
      message: issue.message,
    }));
    return failure(res, 400, "VALIDATION_ERROR", error.issues[0]?.message ?? "Validation failed.", issues);
  }
  if (error instanceof SyntaxError && "body" in error) {
    return failure(res, 400, "INVALID_JSON", "The request body must be valid JSON.");
  }
  if (error && typeof error === "object" && "type" in error && error.type === "entity.too.large") {
    return failure(res, 413, "PAYLOAD_TOO_LARGE", "The request payload is too large.");
  }

  // MongoDB duplicate key error (E11000)
  if (getNumericCode(error) === 11000) {
    return failure(res, 409, "CONFLICT", "A record with these details already exists.");
  }
  if (error instanceof Error && MONGO_UNAVAILABLE_NAMES.has(error.name)) {
    console.error("[apiforge] Database unavailable:", describeError(error));
    return failure(res, 503, "SERVICE_UNAVAILABLE", "The database is temporarily unavailable. Please try again shortly.");
  }

  console.error("[apiforge] Unhandled error:", describeError(error));
  return failure(res, 500, "INTERNAL_ERROR", "Something went wrong. Please try again.");
}
