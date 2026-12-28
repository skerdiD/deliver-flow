import type { RequestHandler } from "express";
import {
  getCurrentUser,
  requireCurrentProfile,
  requireRole,
} from "../services/auth/identity.js";
import { AppError } from "../lib/app-error.js";

export const requireSession: RequestHandler = async (
  _request,
  response,
  next,
) => {
  const user = await getCurrentUser();
  if (!user)
    throw new AppError(401, "AUTH_REQUIRED", "Please sign in to continue.");
  response.locals.userId = user.id;
  next();
};
export function requireMember(role?: "owner" | "client"): RequestHandler {
  return async (_request, response, next) => {
    const profile = await (role ? requireRole(role) : requireCurrentProfile());
    response.locals.userId = profile.id;
    response.locals.identity = {
      userId: profile.id,
      workspaceId: profile.workspace_id,
      role: profile.role,
    };
    next();
  };
}
