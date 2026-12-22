import { randomBytes } from "node:crypto";
import { readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";

const SECRET_FILE = path.join(process.cwd(), ".jwt-secret");
export const MIN_SECRET_LENGTH = 32;

let cachedSecret: string | null = null;

/**
 * Fallback signing secret for environments where JWT_SECRET is not configured.
 * Generates a 256-bit random secret once and persists it to a git-ignored file.
 */
export async function getOrCreateRuntimeSecret(): Promise<string> {
  if (cachedSecret) return cachedSecret;

  try {
    const existing = (await readFile(SECRET_FILE, "utf8")).trim();
    if (existing.length >= MIN_SECRET_LENGTH) {
      cachedSecret = existing;
      return cachedSecret;
    }
  } catch {
    // Expected on first start.
  }

  const generated = randomBytes(32).toString("hex");
  const tempFile = `${SECRET_FILE}.${process.pid}.tmp`;

  try {
    await writeFile(tempFile, generated, { mode: 0o600 });
    await rename(tempFile, SECRET_FILE);
  } catch {
    throw new Error(
      "JWT_SECRET is not set and a runtime secret could not be written to disk. Set JWT_SECRET in the environment.",
    );
  }

  cachedSecret = generated;
  return cachedSecret;
}
