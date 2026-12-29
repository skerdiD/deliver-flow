import { z } from "zod";
import {
  clientFeedbackSchema,
  clientApprovalActionSchema,
  clientApprovalChangeRequestSchema,
} from "../../../shared/src/domain/features/client/portal/portal-validation.js";
export const projectParams = z.object({ projectId: z.string().uuid() });
export const projectSelection = z.object({
  projectId: z.union([z.string(), z.array(z.string())]).optional(),
});
export const feedbackInput = clientFeedbackSchema.extend({
  projectId: z.string().uuid(),
});
export function feedbackValidationMessage(error: z.ZodError) {
  return error.issues.some((issue) => issue.path[0] === "projectId")
    ? "You do not have access to this project."
    : "Please write a short feedback message first.";
}
const approvalIds = {
  projectId: z.string().uuid(),
  approvalId: z.string().uuid(),
};
export const approvalInput = z.discriminatedUnion("status", [
  clientApprovalActionSchema.extend({
    ...approvalIds,
    status: z.literal("approved"),
  }),
  clientApprovalChangeRequestSchema.extend(approvalIds),
]);
export function approvalValidationMessage(
  error: z.ZodError,
  input: Record<string, unknown>,
) {
  if (
    error.issues.some((issue) =>
      ["projectId", "approvalId", "status"].includes(String(issue.path[0])),
    )
  )
    return "Approval request is invalid.";
  return input.status === "changes_requested"
    ? "Please check your change request."
    : "Please check your approval note.";
}
export const notificationLimit = z.object({
  limit: z.coerce
    .number()
    .int()
    .refine((value) => [8, 25, 50].includes(value))
    .default(25),
});
