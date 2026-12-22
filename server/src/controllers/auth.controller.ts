import type { Response } from "express";
import type { AuthenticatedRequest } from "../middleware/auth.js";
import { ok } from "../lib/http.js";
import { clearSession, createSession } from "../lib/session.js";
import { loginUser, registerUser, updateProfile } from "../services/auth.service.js";
import { loginSchema, registerSchema, updateProfileSchema } from "../validators/auth.schema.js";

export async function register(req: AuthenticatedRequest, res: Response): Promise<void> {
  const input = registerSchema.parse(req.body);
  const user = await registerUser(input);
  await createSession(res, user);
  ok(res, { user }, 201);
}

export async function login(req: AuthenticatedRequest, res: Response): Promise<void> {
  const input = loginSchema.parse(req.body);
  const user = await loginUser(input);
  await createSession(res, user);
  ok(res, { user });
}

export function logout(_req: AuthenticatedRequest, res: Response): void {
  clearSession(res);
  ok(res, { loggedOut: true });
}

export function getMe(req: AuthenticatedRequest, res: Response): void {
  ok(res, { user: req.user });
}

export async function patchMe(req: AuthenticatedRequest, res: Response): Promise<void> {
  const input = updateProfileSchema.parse(req.body);
  const user = await updateProfile(req.user!.id, input);
  ok(res, { user });
}
