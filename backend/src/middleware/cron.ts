import { timingSafeEqual } from "node:crypto";
import type { RequestHandler } from "express";
import type { Environment } from "../config/env.js";
import { AppError } from "../lib/app-error.js";

export function validCronSecret(
  authorization: string | undefined,
  env: Environment,
) {
  const secret = env.NOTIFICATIONS_CRON_SECRET || env.CRON_SECRET;
  if (!secret) return false;
  const expected = Buffer.from(`Bearer ${secret}`);
  const received = Buffer.from(authorization ?? "");
  return (
    expected.length === received.length && timingSafeEqual(expected, received)
  );
}
export const paymentCronPath = "/api/internal/notifications/payments";
export function requireCron(env: Environment): RequestHandler {
  return (request, _response, next) => {
    if (!validCronSecret(request.get("Authorization"), env))
      throw new AppError(404, "NOT_FOUND", "Not found.");
    next();
  };
}
