/** Error with an HTTP status and a stable machine-readable code. Safe to show to users. */
export class AppError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = "AppError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export const Errors = {
  badRequest: (message: string, code = "BAD_REQUEST", details?: unknown) =>
    new AppError(400, code, message, details),
  unauthorized: (message = "Authentication required. Please log in.", code = "UNAUTHORIZED") =>
    new AppError(401, code, message),
  forbidden: (message = "Access denied.") => new AppError(403, "FORBIDDEN", message),
  notFound: (message = "The requested resource was not found.") =>
    new AppError(404, "NOT_FOUND", message),
  conflict: (message: string) => new AppError(409, "CONFLICT", message),
};

/** Server-side log helper. Logs the error type and message only, never stacks or secrets. */
export function describeError(error: unknown): string {
  if (error instanceof Error) return `${error.name}: ${error.message}`;
  return "Unknown error";
}
