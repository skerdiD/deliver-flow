import type { ErrorRequestHandler, RequestHandler } from "express";
import * as Sentry from "@sentry/node";
import { AppError } from "../lib/app-error.js";

export const notFound: RequestHandler = () => {
  throw new AppError(404, "NOT_FOUND", "Not found.");
};
export const errorHandler: ErrorRequestHandler = (
  error: unknown,
  _request,
  response,
  next,
) => {
  if (response.headersSent) {
    next(error);
    return;
  }
  let appError: AppError;
  if (error instanceof AppError) appError = error;
  else if (
    typeof error === "object" &&
    error !== null &&
    "type" in error &&
    error.type === "entity.too.large"
  ) {
    appError = new AppError(
      413,
      "PAYLOAD_TOO_LARGE",
      "Request body is too large.",
    );
  } else if (
    error instanceof URIError &&
    "status" in error &&
    error.status === 400
  ) {
    appError = new AppError(400, "INVALID_PATH", "Request path is invalid.");
  } else if (
    error instanceof SyntaxError &&
    "type" in error &&
    error.type === "entity.parse.failed"
  ) {
    appError = new AppError(
      400,
      "INVALID_JSON",
      "Request body must be valid JSON.",
    );
  } else {
    appError = new AppError(
      500,
      "INTERNAL_ERROR",
      "We could not complete that request.",
    );
  }
  if (appError.status >= 500) Sentry.captureException(error);
  response.status(appError.status).json({
    error: {
      code: appError.code,
      message: appError.message,
      ...(appError.fields ? { fields: appError.fields } : {}),
      requestId: response.locals.requestId,
    },
  });
};
