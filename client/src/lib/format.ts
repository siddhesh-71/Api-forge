import type { HistoryOutcome, HttpMethod } from "@/types/apiforge";

export type Tone = "neutral" | "success" | "info" | "warning" | "danger";

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}

export function statusTone(status: number | null): Tone {
  if (status === null) return "danger";
  if (status >= 500) return "danger";
  if (status >= 400) return "warning";
  if (status >= 300) return "info";
  if (status >= 200) return "success";
  return "neutral";
}

export const METHOD_TEXT_CLASS: Record<HttpMethod, string> = {
  GET: "text-emerald-400",
  POST: "text-amber-300",
  PUT: "text-sky-300",
  PATCH: "text-violet-300",
  DELETE: "text-rose-400",
};

export const OUTCOME_LABELS: Record<HistoryOutcome, string> = {
  success: "Success",
  client_error: "Client error",
  server_error: "Server error",
  network_error: "Network error",
  timeout: "Timeout",
  blocked: "Blocked",
};

export const OUTCOME_TONES: Record<HistoryOutcome, Tone> = {
  success: "success",
  client_error: "warning",
  server_error: "danger",
  network_error: "danger",
  timeout: "warning",
  blocked: "danger",
};

const STATUS_HINTS: Record<number, string> = {
  201: "Created: the target API created a new resource.",
  202: "Accepted: the request was accepted for processing.",
  204: "No Content: the request succeeded and the response has no body.",
  301: "Moved permanently. APIForge does not follow redirects, so check the Location header.",
  302: "Found (redirect). APIForge does not follow redirects, so check the Location header.",
  304: "Not modified: the cached copy is still valid.",
  400: "Bad Request: check the body, parameters and headers.",
  401: "Unauthorized: the target rejected the credentials. Check the Authentication tab.",
  403: "Forbidden: the credentials are valid but lack permission for this resource.",
  404: "Not Found: verify the URL path and parameters.",
  405: "Method Not Allowed: the endpoint does not accept this HTTP method.",
  409: "Conflict: the resource already exists or is in a conflicting state.",
  422: "Unprocessable Entity: the target rejected the payload contents.",
  429: "Too Many Requests: the target API is rate limiting this client.",
  500: "Internal Server Error: the target API failed while handling the request.",
  502: "Bad Gateway: the target API received an invalid response from its upstream.",
  503: "Service Unavailable: the target API is temporarily down or overloaded.",
  504: "Gateway Timeout: the target API's upstream timed out.",
};

export function statusHint(status: number): string | null {
  if (STATUS_HINTS[status]) return STATUS_HINTS[status];
  if (status >= 500) return "The target API reported a server error.";
  if (status >= 400) return "The target API rejected the request.";
  return null;
}
