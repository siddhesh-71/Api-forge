import type { KeyValueItem } from "@/types/apiforge";

/**
 * Builds an absolute URL with enabled query parameters appended.
 * Values are encoded by URLSearchParams. Throws if rawUrl is not absolute.
 */
export function buildUrlWithParams(rawUrl: string, params: KeyValueItem[]): URL {
  const url = new URL(rawUrl.trim());
  for (const param of params) {
    const key = param.key.trim();
    if (!param.enabled || !key) continue;
    url.searchParams.append(key, param.value);
  }
  return url;
}

/**
 * Shared http(s) URL check used by client-side forms and server-side Zod refinements,
 * so both layers accept exactly the same URLs.
 */
export function isHttpUrl(value: string): boolean {
  try {
    const { protocol } = new URL(value.trim());
    return protocol === "http:" || protocol === "https:";
  } catch {
    return false;
  }
}
