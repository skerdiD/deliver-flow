import { randomUUID } from "node:crypto";
import type { RequestHandler } from "express";

export type RequestLog = {
  requestId: string;
  method: string;
  status: number;
  durationMs: number;
};
export const writeRequestLog = (entry: RequestLog) =>
  console.info(JSON.stringify(entry));
export function requestContext(
  logger: (entry: RequestLog) => void,
): RequestHandler {
  return (request, response, next) => {
    const start = performance.now();
    response.locals.requestId = randomUUID();
    response.setHeader("X-Request-Id", response.locals.requestId);
    // Paths/queries, credentials, bodies, headers and invite tokens are never logged.
    response.once("finish", () =>
      logger({
        requestId: response.locals.requestId,
        method: request.method,
        status: response.statusCode,
        durationMs: Math.round(performance.now() - start),
      }),
    );
    next();
  };
}
