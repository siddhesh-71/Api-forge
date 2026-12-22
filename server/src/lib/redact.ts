const SENSITIVE_PARAM_PATTERN = /(token|secret|pass|pwd|key|auth|signature|sig|session|credential)/i;
const MAX_STORED_URL_LENGTH = 2048;

/**
 * Produces the URL that is safe to store in request history.
 * Removes userinfo and redacts query values whose names look like credentials.
 */
export function redactUrlForHistory(url: URL): string {
  const safe = new URL(url.toString());
  safe.username = "";
  safe.password = "";

  if (safe.search) {
    const redacted = new URLSearchParams();
    for (const [key, value] of safe.searchParams) {
      redacted.append(key, SENSITIVE_PARAM_PATTERN.test(key) ? "[REDACTED]" : value);
    }
    safe.search = redacted.toString();
  }

  return safe.toString().slice(0, MAX_STORED_URL_LENGTH);
}
