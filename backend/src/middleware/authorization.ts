import type { RequestHandler } from "express";
import type { Identity } from "../services/identity.js";
import { AppError } from "../lib/app-error.js";

export function requireProfile(
  resolveIdentity: (userId: string) => Promise<Identity>,
): RequestHandler {
  return async (_request, response, next) => {
    if (!response.locals.userId)
      throw new AppError(401, "AUTH_REQUIRED", "Please sign in to continue.");
    response.locals.identity = await resolveIdentity(response.locals.userId);
    next();
  };
}
export function requireRole(role: Identity["role"]): RequestHandler {
  return (_request, response, next) => {
    if (!response.locals.identity)
      throw new AppError(401, "AUTH_REQUIRED", "Please sign in to continue.");
    if (response.locals.identity.role !== role)
      throw new AppError(
        403,
        "ROLE_FORBIDDEN",
        "You do not have access to this area.",
      );
    next();
  };
}
