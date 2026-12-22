// Shared types used by both the browser and the server.

export const HTTP_METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE"] as const;
export type HttpMethod = (typeof HTTP_METHODS)[number];

export const AUTH_TYPES = ["none", "bearer", "basic"] as const;
export type AuthType = (typeof AUTH_TYPES)[number];

export const HISTORY_OUTCOMES = [
  "success",
  "client_error",
  "server_error",
  "network_error",
  "timeout",
  "blocked",
] as const;
export type HistoryOutcome = (typeof HISTORY_OUTCOMES)[number];

export interface KeyValueItem {
  key: string;
  value: string;
  enabled: boolean;
}

/** Credentials are sent once with an execution request and are never persisted. */
export type AuthConfig =
  | { type: "none" }
  | { type: "bearer"; token: string }
  | { type: "basic"; username: string; password: string };

export interface ExecutePayload {
  method: HttpMethod;
  url: string;
  params: KeyValueItem[];
  headers: KeyValueItem[];
  auth: AuthConfig;
  body: string;
}

export type BodyType = "json" | "text" | "binary" | "empty";

export interface ResponseHeader {
  name: string;
  value: string;
}

export interface ExecuteResult {
  method: HttpMethod;
  requestUrl: string;
  status: number;
  statusText: string;
  headers: ResponseHeader[];
  body: string;
  bodyType: BodyType;
  contentType: string | null;
  sizeBytes: number;
  truncated: boolean;
  timeMs: number;
  outcome: HistoryOutcome;
}

export interface ApiUser {
  id: string;
  name: string;
  email: string;
  createdAt: string;
}

export interface CollectionItem {
  id: string;
  name: string;
  description: string;
  requestCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface SavedRequestItem {
  id: string;
  collectionId: string;
  name: string;
  method: HttpMethod;
  url: string;
  params: KeyValueItem[];
  headers: KeyValueItem[];
  body: string;
  authType: AuthType;
  createdAt: string;
  updatedAt: string;
}

export interface HistoryItem {
  id: string;
  method: HttpMethod;
  url: string;
  statusCode: number | null;
  responseTime: number | null;
  responseSize: number | null;
  outcome: HistoryOutcome;
  errorMessage: string | null;
  createdAt: string;
}

export interface Paginated<T> {
  items: T[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export interface DashboardStats {
  totals: {
    savedRequests: number;
    collections: number;
    historyAttempts: number;
    successfulAttempts: number;
  };
  successRate: number | null;
  averageResponseTimeMs: number | null;
  recentActivity: HistoryItem[];
  recentCollections: CollectionItem[];
}

export type ApiSuccess<T> = { success: true; data: T };
export type ApiFailure = {
  success: false;
  error: { code: string; message: string; details?: unknown };
};
export type ApiResponse<T> = ApiSuccess<T> | ApiFailure;
