import type { ApiResponse } from "@/types/apiforge";

export class ApiClientError extends Error {
  readonly code: string;
  readonly status: number;
  readonly details?: unknown;

  constructor(message: string, code: string, status: number, details?: unknown) {
    super(message);
    this.name = "ApiClientError";
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

export type HttpVerb = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export interface ApiRequestOptions {
  method?: HttpVerb;
  body?: unknown;
}

/** Calls an APIForge JSON endpoint and unwraps the `{ success, data | error }` envelope. */
export async function apiRequest<T = unknown>(path: string, options: ApiRequestOptions = {}): Promise<T> {
  const init: RequestInit = { method: options.method ?? "GET", cache: "no-store" };
  if (options.body !== undefined) {
    init.headers = { "Content-Type": "application/json" };
    init.body = JSON.stringify(options.body);
  }

  let response: Response;
  try {
    response = await fetch(path, init);
  } catch {
    throw new ApiClientError("Could not reach the APIForge server. Check that it is running.", "NETWORK_ERROR", 0);
  }

  let payload: ApiResponse<T> | null = null;
  try {
    payload = (await response.json()) as ApiResponse<T>;
  } catch {
    payload = null;
  }

  if (!payload || !payload.success) {
    const error = payload && !payload.success ? payload.error : undefined;
    throw new ApiClientError(
      error?.message ?? `Request failed with status ${response.status}.`,
      error?.code ?? "HTTP_ERROR",
      response.status,
      error?.details,
    );
  }

  return payload.data;
}

/** Normalises any thrown value into a displayable code and message. */
export function errorInfo(error: unknown): { code: string; message: string } {
  if (error instanceof ApiClientError) {
    return { code: error.code, message: error.message };
  }
  return { code: "CLIENT_ERROR", message: "An unexpected error occurred. Please try again." };
}
