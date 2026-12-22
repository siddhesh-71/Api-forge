import type { BodyType, ExecuteResult, HistoryOutcome, HttpMethod, KeyValueItem } from "../types/apiforge.js";
import { buildUrlWithParams } from "../lib/url-utils.js";
import { AppError, describeError } from "../lib/errors.js";
import { redactUrlForHistory } from "../lib/redact.js";
import { sendOutboundRequest, type OutboundResponse } from "../lib/outbound-http.js";
import { assertAllowedDestination, BlockedDestinationError, DnsResolutionError } from "../lib/ssrf.js";
import { LIMITS } from "../config/index.js";
import type { ExecuteInput } from "../validators/execute.schema.js";
import { recordHistory, type HistoryRecord } from "./history.service.js";

const BODY_METHODS: ReadonlySet<HttpMethod> = new Set<HttpMethod>(["POST", "PUT", "PATCH", "DELETE"]);
const HEADER_NAME_PATTERN = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
const CONTROL_CHARS = /[\r\n\0]/;

const CONTROLLED_HEADERS = new Set([
  "host",
  "connection",
  "content-length",
  "transfer-encoding",
  "keep-alive",
  "upgrade",
  "proxy-connection",
  "proxy-authorization",
  "te",
  "trailer",
  "expect",
]);

const TIMEOUT_ERROR_NAMES = new Set(["TimeoutError", "AbortError"]);
const TIMEOUT_ERROR_CODES = new Set(["UND_ERR_CONNECT_TIMEOUT", "UND_ERR_HEADERS_TIMEOUT", "UND_ERR_BODY_TIMEOUT"]);
const DNS_ERROR_CODES = new Set(["ENOTFOUND", "EAI_AGAIN"]);

interface FailureInfo {
  outcome: HistoryOutcome;
  status: number;
  code: string;
  message: string;
  logMessage: string;
}

interface ErrorLike {
  name?: string;
  code?: string;
  cause?: unknown;
}

/**
 * Validates the request, enforces the SSRF policy, performs the real HTTP call, and
 * records a history entry for every real execution attempt.
 */
export async function executeRequest(userId: string, input: ExecuteInput): Promise<ExecuteResult> {
  const target = parseTargetUrl(input.url, input.params ?? []);
  const body = prepareBody(input.method, input.body);
  const headers = buildOutboundHeaders(input.headers ?? [], input.auth, body !== undefined);

  try {
    await assertAllowedDestination(target);
  } catch (error) {
    if (error instanceof BlockedDestinationError) {
      await logAttempt(userId, input.method, target, {
        outcome: "blocked",
        errorMessage: "Blocked by destination security policy.",
      });
      throw new AppError(
        403,
        "DESTINATION_BLOCKED",
        "This destination is blocked. Private, loopback, link-local and cloud metadata addresses are not allowed.",
      );
    }
    if (error instanceof DnsResolutionError) {
      await logAttempt(userId, input.method, target, {
        outcome: "network_error",
        errorMessage: "DNS resolution failed.",
      });
      throw new AppError(502, "DNS_RESOLUTION_FAILED", "The host name could not be resolved.");
    }
    throw error;
  }

  let outbound: OutboundResponse;
  try {
    outbound = await sendOutboundRequest({ method: input.method, url: target, headers, body });
  } catch (error) {
    const failure = classifyFailure(error);
    await logAttempt(userId, input.method, target, {
      outcome: failure.outcome,
      errorMessage: failure.logMessage,
    });
    throw new AppError(failure.status, failure.code, failure.message);
  }

  const result = buildResult(input.method, target, outbound);
  await logAttempt(userId, input.method, target, {
    outcome: result.outcome,
    statusCode: outbound.status,
    responseTime: outbound.timeMs,
    responseSize: outbound.sizeBytes,
  });
  return result;
}

function parseTargetUrl(rawUrl: string, params: KeyValueItem[]): URL {
  let target: URL;
  try {
    target = buildUrlWithParams(rawUrl, params);
  } catch {
    throw new AppError(400, "INVALID_URL", "Enter a valid absolute URL, including http:// or https://.");
  }

  if (target.protocol !== "http:" && target.protocol !== "https:") {
    throw new AppError(400, "UNSUPPORTED_PROTOCOL", "Only http:// and https:// URLs are supported.");
  }
  if (target.username || target.password) {
    throw new AppError(
      400,
      "CREDENTIALS_IN_URL",
      "Remove credentials from the URL and use the Authentication tab instead.",
    );
  }
  return target;
}

function prepareBody(method: HttpMethod, rawBody: string | undefined): string | undefined {
  if (!BODY_METHODS.has(method)) return undefined;

  const trimmed = rawBody?.trim();
  if (!trimmed) return undefined;

  try {
    JSON.parse(trimmed);
  } catch (error) {
    throw new AppError(400, "INVALID_JSON", `Request body is not valid JSON: ${describeJsonError(error)}`);
  }
  return trimmed;
}

function describeJsonError(error: unknown): string {
  return error instanceof Error ? error.message : "unexpected token";
}

function buildOutboundHeaders(
  headers: KeyValueItem[],
  auth: ExecuteInput["auth"],
  hasBody: boolean,
): [string, string][] {
  let pairs: [string, string][] = [];

  for (const header of headers) {
    if (!header.enabled) continue;
    const name = header.key.trim();
    if (!name) continue;

    if (!HEADER_NAME_PATTERN.test(name)) {
      throw new AppError(400, "INVALID_HEADER", `Header name "${name}" contains invalid characters.`);
    }
    if (CONTROL_CHARS.test(header.value)) {
      throw new AppError(400, "INVALID_HEADER", `Header "${name}" contains invalid characters.`);
    }
    if (CONTROLLED_HEADERS.has(name.toLowerCase())) continue;

    pairs.push([name, header.value.trim()]);
  }

  if (auth && auth.type !== "none") {
    let authorization: string;
    if (auth.type === "bearer") {
      if (CONTROL_CHARS.test(auth.token)) {
        throw new AppError(400, "INVALID_AUTH", "The bearer token contains invalid characters.");
      }
      authorization = `Bearer ${auth.token}`;
    } else {
      if (auth.username.includes(":")) {
        throw new AppError(400, "INVALID_AUTH", "The Basic auth username cannot contain a colon.");
      }
      authorization = `Basic ${Buffer.from(`${auth.username}:${auth.password}`).toString("base64")}`;
    }
    pairs = pairs.filter(([name]) => name.toLowerCase() !== "authorization");
    pairs.push(["Authorization", authorization]);
  }

  if (hasBody && !pairs.some(([name]) => name.toLowerCase() === "content-type")) {
    pairs.push(["Content-Type", "application/json"]);
  }

  return pairs;
}

async function logAttempt(
  userId: string,
  method: HttpMethod,
  target: URL,
  details: Omit<HistoryRecord, "method" | "url">,
): Promise<void> {
  try {
    await recordHistory(userId, { method, url: redactUrlForHistory(target), ...details });
  } catch (error) {
    console.error("[apiforge] Failed to record request history:", describeError(error));
  }
}

function collectErrorChain(error: unknown): ErrorLike[] {
  const chain: ErrorLike[] = [];
  let current: unknown = error;
  for (let depth = 0; depth < 5 && current && typeof current === "object"; depth += 1) {
    chain.push(current as ErrorLike);
    current = (current as ErrorLike).cause;
  }
  return chain;
}

function classifyFailure(error: unknown): FailureInfo {
  const chain = collectErrorChain(error);
  const matches = (predicate: (item: ErrorLike) => boolean) => chain.some(predicate);

  if (matches((item) => item.name === "BlockedDestinationError")) {
    return {
      outcome: "blocked",
      status: 403,
      code: "DESTINATION_BLOCKED",
      message: "This destination is blocked by APIForge's security policy.",
      logMessage: "Blocked by destination security policy.",
    };
  }
  if (matches((item) => TIMEOUT_ERROR_NAMES.has(item.name ?? "") || TIMEOUT_ERROR_CODES.has(item.code ?? ""))) {
    return {
      outcome: "timeout",
      status: 504,
      code: "TARGET_TIMEOUT",
      message: `The target API did not respond within ${Math.round(LIMITS.requestTimeoutMs / 1000)} seconds.`,
      logMessage: "Request timed out.",
    };
  }
  if (matches((item) => DNS_ERROR_CODES.has(item.code ?? ""))) {
    return {
      outcome: "network_error",
      status: 502,
      code: "DNS_RESOLUTION_FAILED",
      message: "The host name could not be resolved.",
      logMessage: "DNS resolution failed.",
    };
  }
  if (matches((item) => item.code === "ECONNREFUSED")) {
    return {
      outcome: "network_error",
      status: 502,
      code: "CONNECTION_REFUSED",
      message: "The target host refused the connection.",
      logMessage: "Connection refused.",
    };
  }
  return {
    outcome: "network_error",
    status: 502,
    code: "TARGET_UNREACHABLE",
    message: "Could not reach the target API. Check the URL and try again.",
    logMessage: "Target unreachable.",
  };
}

function buildResult(method: HttpMethod, target: URL, outbound: OutboundResponse): ExecuteResult {
  const outcome = outcomeForStatus(outbound.status);
  const { body, bodyType } = formatResponseBody(outbound.bytes, outbound.contentType);

  return {
    method,
    requestUrl: target.toString(),
    status: outbound.status,
    statusText: outbound.statusText,
    headers: outbound.headers,
    body,
    bodyType,
    contentType: outbound.contentType,
    sizeBytes: outbound.sizeBytes,
    truncated: outbound.truncated,
    timeMs: outbound.timeMs,
    outcome,
  };
}

function outcomeForStatus(status: number): HistoryOutcome {
  if (status >= 200 && status < 400) return "success";
  if (status >= 400 && status < 500) return "client_error";
  return "server_error";
}

const TEXT_MIME_PREFIXES = ["text/", "application/xml", "application/xhtml", "application/x-www-form-urlencoded"];

function isTextualContentType(contentType: string | null): boolean {
  if (!contentType) return true;
  const mime = contentType.split(";")[0]?.trim().toLowerCase() ?? "";
  if (mime.includes("json") || mime.endsWith("+xml")) return true;
  return TEXT_MIME_PREFIXES.some((prefix) => mime.startsWith(prefix));
}

function formatResponseBody(bytes: Uint8Array, contentType: string | null): { body: string; bodyType: BodyType } {
  if (bytes.byteLength === 0) {
    return { body: "", bodyType: "empty" };
  }
  if (!isTextualContentType(contentType)) {
    return { body: "", bodyType: "binary" };
  }

  const text = new TextDecoder("utf-8", { fatal: false }).decode(bytes);
  try {
    const parsed = JSON.parse(text);
    return { body: JSON.stringify(parsed, null, 2), bodyType: "json" };
  } catch {
    return { body: text, bodyType: "text" };
  }
}
