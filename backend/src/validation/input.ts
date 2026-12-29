import type { RequestHandler, Response } from "express";
import { z } from "zod";
import { AppError } from "../lib/app-error.js";

export function validateInput(
  schema: z.ZodType,
  source: "body" | "query" = "body",
  validationMessage?: (
    error: z.ZodError,
    input: Record<string, unknown>,
  ) => string,
): RequestHandler {
  return (request, response, next) => {
    const raw: unknown = source === "query" ? request.query : request.body;
    const input = {
      ...(typeof raw === "object" && raw !== null ? raw : {}),
      ...request.params,
    };
    const result = schema.safeParse(input);
    if (!result.success) {
      const fields: Record<string, string[]> = {};
      for (const issue of result.error.issues)
        (fields[issue.path.join(".") || source] ??= []).push(issue.message);
      throw new AppError(
        422,
        "VALIDATION_FAILED",
        validationMessage?.(result.error, input) ??
          schema.description ??
          "Please check the form fields.",
        fields,
      );
    }
    response.locals.validatedInput = result.data;
    next();
  };
}
export function readInput<T>(response: Response, schema: z.ZodType<T>): T {
  return schema.parse(response.locals.validatedInput);
}
// Legacy route validators accept friendly strings, whereas stored keys are UUIDs.
// Treat accepted-but-unstored keys as missing rather than allowing SQL cast errors.
export function storedId(value: string): string {
  if (!z.string().uuid().safeParse(value).success)
    throw new AppError(404, "NOT_FOUND", "Not found.");
  return value;
}
