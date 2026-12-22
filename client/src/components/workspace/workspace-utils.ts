import type { AuthType, HttpMethod, KeyValueItem } from "@/types/apiforge";
import { buildUrlWithParams } from "@/lib/url-utils";

export interface KeyValueRow extends KeyValueItem {
  id: string;
}

let rowCounter = 0;

/** Creates an editable key/value row. Ids are only used as React keys. */
export function createRow(key = "", value = "", enabled = true): KeyValueRow {
  rowCounter += 1;
  return { id: `row-${rowCounter}`, key, value, enabled };
}

export function stripRows(rows: KeyValueRow[]): KeyValueItem[] {
  return rows.map(({ key, value, enabled }) => ({ key, value, enabled }));
}

export function toRows(items: KeyValueItem[]): KeyValueRow[] {
  return items.map((item) => createRow(item.key, item.value, item.enabled));
}

export interface AuthState {
  type: AuthType;
  token: string;
  username: string;
  password: string;
}

export const DEFAULT_AUTH: AuthState = { type: "none", token: "", username: "", password: "" };

export function methodSupportsBody(method: HttpMethod): boolean {
  return method !== "GET";
}

/** Returns a readable error for invalid JSON, or null when the body is empty or valid. */
export function validateJsonBody(body: string): string | null {
  if (!body.trim()) return null;
  try {
    JSON.parse(body);
    return null;
  } catch (error) {
    return `Invalid JSON: ${error instanceof Error ? error.message : "syntax error"}`;
  }
}

/** Live preview of the final URL with encoded query parameters. */
export function buildPreviewUrl(url: string, params: KeyValueRow[]): string {
  if (!url.trim()) return "";
  try {
    return buildUrlWithParams(url, stripRows(params)).toString();
  } catch {
    return "";
  }
}

export function defaultRequestName(method: HttpMethod, url: string): string {
  try {
    return `${method} ${new URL(url).pathname || "/"}`;
  } catch {
    return `${method} request`;
  }
}
