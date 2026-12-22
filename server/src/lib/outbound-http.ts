import type { LookupFunction } from "node:net";
import { Agent, fetch as undiciFetch } from "undici";
import type { ResponseHeader } from "../types/apiforge.js";
import { LIMITS } from "../config/index.js";
import { safeLookup } from "./ssrf.js";

type UndiciResponse = Awaited<ReturnType<typeof undiciFetch>>;

const dispatcher = new Agent({
  connect: {
    lookup: safeLookup as unknown as LookupFunction,
    timeout: 10_000,
  },
  headersTimeout: LIMITS.requestTimeoutMs,
  bodyTimeout: LIMITS.requestTimeoutMs,
});

export interface OutboundRequest {
  method: string;
  url: URL;
  headers: [string, string][];
  body?: string;
}

export interface OutboundResponse {
  status: number;
  statusText: string;
  headers: ResponseHeader[];
  bytes: Uint8Array;
  sizeBytes: number;
  truncated: boolean;
  contentType: string | null;
  timeMs: number;
}

async function readLimitedBody(
  response: UndiciResponse,
  maxBytes: number,
): Promise<{ bytes: Uint8Array; sizeBytes: number; truncated: boolean }> {
  if (!response.body) {
    return { bytes: new Uint8Array(0), sizeBytes: 0, truncated: false };
  }

  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let received = 0;
  let truncated = false;

  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;

    const remaining = maxBytes - received;
    if (value.byteLength > remaining) {
      if (remaining > 0) {
        chunks.push(value.subarray(0, remaining));
        received += remaining;
      }
      truncated = true;
      await reader.cancel().catch(() => undefined);
      break;
    }

    chunks.push(value);
    received += value.byteLength;
  }

  return { bytes: Buffer.concat(chunks), sizeBytes: received, truncated };
}

/**
 * Executes a single outbound HTTP request with a hard timeout, no redirect following,
 * an SSRF-safe DNS lookup, and a capped response body.
 */
export async function sendOutboundRequest(request: OutboundRequest): Promise<OutboundResponse> {
  const startedAt = performance.now();

  const response = await undiciFetch(request.url.toString(), {
    method: request.method,
    headers: request.headers,
    body: request.body,
    redirect: "manual",
    signal: AbortSignal.timeout(LIMITS.requestTimeoutMs),
    dispatcher,
  });

  const body = await readLimitedBody(response, LIMITS.maxResponseBytes);

  const headers: ResponseHeader[] = [];
  response.headers.forEach((value, name) => {
    headers.push({ name, value });
  });

  return {
    status: response.status,
    statusText: response.statusText,
    headers,
    bytes: body.bytes,
    sizeBytes: body.sizeBytes,
    truncated: body.truncated,
    contentType: response.headers.get("content-type"),
    timeMs: Math.round(performance.now() - startedAt),
  };
}
