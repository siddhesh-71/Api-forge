import type { Request, Response } from "express";
import { jwtVerify, SignJWT } from "jose";
import type { ApiUser } from "../types/apiforge.js";
import { ENV, SESSION_COOKIE_NAME } from "../config/index.js";
import { MIN_SECRET_LENGTH, getOrCreateRuntimeSecret } from "./runtime-secret.js";
import { getUserById } from "../services/auth.service.js";

const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7;

async function getSigningKey(): Promise<Uint8Array> {
  const fromEnv = ENV.jwtSecret;
  if (fromEnv !== undefined && fromEnv.length > 0 && fromEnv !== "replace-with-a-long-random-secret") {
    if (fromEnv.length < MIN_SECRET_LENGTH) {
      throw new Error("JWT_SECRET must be at least 32 characters.");
    }
    return new TextEncoder().encode(fromEnv);
  }
  return new TextEncoder().encode(await getOrCreateRuntimeSecret());
}

async function signSessionToken(userId: string, email: string): Promise<string> {
  return new SignJWT({ email })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(userId)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_TTL_SECONDS}s`)
    .sign(await getSigningKey());
}

async function verifySessionToken(token: string): Promise<string | null> {
  try {
    const { payload } = await jwtVerify(token, await getSigningKey(), { algorithms: ["HS256"] });
    return typeof payload.sub === "string" ? payload.sub : null;
  } catch {
    return null;
  }
}

/** Issues a signed JWT and stores it in an httpOnly cookie on the Express response. */
export async function createSession(res: Response, user: ApiUser): Promise<void> {
  const token = await signSessionToken(user.id, user.email);
  res.cookie(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: ENV.cookieSecure,
    path: "/",
    maxAge: SESSION_TTL_SECONDS * 1000,
  });
}

export function clearSession(res: Response): void {
  res.clearCookie(SESSION_COOKIE_NAME, {
    httpOnly: true,
    sameSite: "lax",
    secure: ENV.cookieSecure,
    path: "/",
  });
}

/** Returns the authenticated user from the session cookie, or null if invalid/absent. */
export async function getSessionUser(req: Request): Promise<ApiUser | null> {
  const token = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  if (!token) return null;

  const userId = await verifySessionToken(token);
  if (!userId) return null;

  return getUserById(userId);
}
