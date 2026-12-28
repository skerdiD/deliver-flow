import { AppError } from "./app-error.js";

type Mutation = { success: boolean; message: string; didMutate?: boolean };
// Existing service result copy is retained at the REST boundary. Services never
// pass database/provider messages here; unexpected failures use fixed copy.
export function mutationResult<T extends Mutation>(result: T): T {
  if (result.success || result.didMutate) return result;
  const { message } = result;
  if (message.includes("Demo workspace"))
    throw new AppError(403, "DEMO_PROTECTED", message);
  if (message.includes("not found") || message.includes("do not have access"))
    throw new AppError(404, "NOT_FOUND", message);
  if (message.includes("already been answered"))
    throw new AppError(409, "APPROVAL_ALREADY_ANSWERED", message);
  if (/could not|unavailable|rolled back|still active/i.test(message))
    throw new AppError(500, "OPERATION_FAILED", message);
  if (message.startsWith("Workspace storage quota exceeded"))
    throw new AppError(409, "STORAGE_QUOTA_EXCEEDED", message);
  throw new AppError(422, "VALIDATION_FAILED", message);
}

export function isUniqueViolation(error: unknown): boolean {
  if (typeof error !== "object" || error === null) return false;
  if ("code" in error && error.code === "23505") return true;
  return "cause" in error && isUniqueViolation(error.cause);
}
