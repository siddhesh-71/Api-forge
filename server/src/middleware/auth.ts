import type { NextFunction, Request, Response } from "express";
import type { ApiUser } from "../types/apiforge.js";
import { Errors } from "../lib/errors.js";
import { getSessionUser } from "../lib/session.js";

export interface AuthenticatedRequest extends Request {
  user?: ApiUser;
}

/** Express middleware that authenticates the user via the session cookie. */
export async function requireAuth(req: AuthenticatedRequest, _res: Response, next: NextFunction): Promise<void> {
  const user = await getSessionUser(req);
  if (!user) {
    throw Errors.unauthorized("Your session has expired. Please log in again.", "UNAUTHENTICATED");
  }
  req.user = user;
  next();
}
