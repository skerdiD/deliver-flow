import type { RequestHandler } from "express";
import type { z } from "zod";
import { AppError } from "../lib/app-error.js";
import type { FieldErrors } from "@deliverflow/shared";

export function validateBody<T>(schema: z.ZodType<T>): RequestHandler {
  return (request, _response, next) => {
    const result = schema.safeParse(request.body);
    if (!result.success) {
      const fields: FieldErrors = {};
      for (const issue of result.error.issues) {
        const key = issue.path.join(".") || "body";
        (fields[key] ??= []).push(issue.message);
      }
      throw new AppError(
        422,
        "VALIDATION_FAILED",
        "Please check the form fields.",
        fields,
      );
    }
    request.body = result.data;
    next();
  };
}
