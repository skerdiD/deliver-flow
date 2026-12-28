import type { RequestHandler } from "express";
import arcjet, { detectBot, shield, tokenBucket } from "@arcjet/node";
import type { Environment } from "../config/env.js";
import { AppError } from "../lib/app-error.js";

export function csrfProtection(
  origins: string[],
  authenticatedMachinePath?: string,
): RequestHandler {
  return (request, _response, next) => {
    if (["GET", "HEAD", "OPTIONS"].includes(request.method)) {
      next();
      return;
    }
    // This exact route has already passed dedicated secret middleware in app.ts.
    if (authenticatedMachinePath && request.path === authenticatedMachinePath) {
      next();
      return;
    }
    if (
      !request.headers.origin ||
      !origins.includes(request.headers.origin) ||
      request.get("X-Requested-With") !== "DeliverFlow"
    ) {
      throw new AppError(
        403,
        "CSRF_REJECTED",
        "Request origin is not allowed.",
      );
    }
    next();
  };
}

export function arcjetProtection(env: Environment): RequestHandler {
  if (!env.ARCJET_KEY) return (_request, _response, next) => next();
  const client = arcjet({
    key: env.ARCJET_KEY,
    rules: [
      shield({ mode: "LIVE" }),
      detectBot({ mode: "LIVE", allow: ["CATEGORY:SEARCH_ENGINE"] }),
      tokenBucket({ mode: "LIVE", refillRate: 10, interval: 60, capacity: 20 }),
    ],
  });
  return async (request, _response, next) => {
    const decision = await client.protect(request, { requested: 1 });
    if (decision.isDenied())
      throw new AppError(
        decision.reason.isRateLimit() ? 429 : 403,
        "REQUEST_REJECTED",
        "Request could not be accepted.",
      );
    if (decision.isErrored())
      throw new AppError(
        503,
        "SECURITY_UNAVAILABLE",
        "Request protection is temporarily unavailable.",
      );
    next();
  };
}
