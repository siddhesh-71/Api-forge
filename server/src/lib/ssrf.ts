import dns from "node:dns";
import ipaddr from "ipaddr.js";

/** Thrown when a destination fails the outbound security policy. */
export class BlockedDestinationError extends Error {
  constructor(message = "This destination is not allowed.") {
    super(message);
    this.name = "BlockedDestinationError";
  }
}

/** Thrown when a hostname cannot be resolved. */
export class DnsResolutionError extends Error {
  constructor() {
    super("DNS resolution failed.");
    this.name = "DnsResolutionError";
  }
}

const BLOCKED_HOSTNAMES = new Set([
  "localhost",
  "localhost.localdomain",
  "ip6-localhost",
  "ip6-loopback",
  "metadata",
  "metadata.google.internal",
  "metadata.goog",
  "instance-data",
  "instance-data.ec2.internal",
  "kubernetes",
  "kubernetes.default",
]);

const BLOCKED_HOSTNAME_SUFFIXES = [
  ".localhost",
  ".local",
  ".localdomain",
  ".internal",
  ".home.arpa",
  ".lan",
  ".intranet",
];

export function normalizeHostname(hostname: string): string {
  let normalized = hostname.toLowerCase();
  if (normalized.startsWith("[") && normalized.endsWith("]")) {
    normalized = normalized.slice(1, -1);
  }
  if (normalized.endsWith(".")) {
    normalized = normalized.slice(0, -1);
  }
  return normalized;
}

/** Name-based block list for loopback, internal and metadata hostnames. */
export function isBlockedHostname(hostname: string): boolean {
  const normalized = normalizeHostname(hostname);
  if (BLOCKED_HOSTNAMES.has(normalized)) return true;
  return BLOCKED_HOSTNAME_SUFFIXES.some((suffix) => normalized.endsWith(suffix));
}

/**
 * Address-based check. Only globally routable unicast addresses are allowed.
 * Rejects loopback, private, link-local, CGNAT, multicast, reserved, documentation, and NAT64.
 */
export function isBlockedAddress(address: string): boolean {
  let parsed: ipaddr.IPv4 | ipaddr.IPv6;
  try {
    parsed = ipaddr.parse(address);
  } catch {
    return true;
  }

  if (parsed.kind() === "ipv6" && (parsed as ipaddr.IPv6).isIPv4MappedAddress()) {
    parsed = (parsed as ipaddr.IPv6).toIPv4Address();
  }

  return parsed.range() !== "unicast";
}

function resolveAll(hostname: string): Promise<dns.LookupAddress[]> {
  return new Promise((resolve, reject) => {
    dns.lookup(hostname, { all: true, verbatim: true }, (error, records) => {
      if (error || records.length === 0) {
        reject(new DnsResolutionError());
      } else {
        resolve(records);
      }
    });
  });
}

/** Pre-flight validation of a target URL. Checks protocol, hostname rules, literal IPs, and DNS records. */
export async function assertAllowedDestination(target: URL): Promise<void> {
  if (target.protocol !== "http:" && target.protocol !== "https:") {
    throw new BlockedDestinationError("Only HTTP and HTTPS destinations are allowed.");
  }

  const hostname = normalizeHostname(target.hostname);
  if (!hostname) {
    throw new BlockedDestinationError("The URL does not contain a valid host.");
  }

  if (isBlockedHostname(hostname)) {
    throw new BlockedDestinationError();
  }

  if (ipaddr.isValid(hostname)) {
    if (isBlockedAddress(hostname)) {
      throw new BlockedDestinationError();
    }
    return;
  }

  const records = await resolveAll(hostname);
  if (records.some((record) => isBlockedAddress(record.address))) {
    throw new BlockedDestinationError("The host resolves to a private or reserved network address.");
  }
}

/** Connect-time DNS lookup used by the outbound HTTP client to prevent DNS rebinding. */
export function safeLookup(
  hostname: string,
  options: dns.LookupOptions,
  callback: (error: NodeJS.ErrnoException | null, address?: string | dns.LookupAddress[], family?: number) => void,
): void {
  dns.lookup(hostname, { all: true, verbatim: true, family: options.family }, (error, records) => {
    if (error) {
      callback(error);
      return;
    }

    const allowed = records.filter((record) => !isBlockedAddress(record.address));
    if (allowed.length === 0) {
      callback(new BlockedDestinationError("The host resolves to a private or reserved network address."));
      return;
    }

    if (options.all) {
      callback(null, allowed);
      return;
    }
    callback(null, allowed[0].address, allowed[0].family);
  });
}
