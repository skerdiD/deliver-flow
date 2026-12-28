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
export const notificationLimit = z.object({
  limit: z.coerce
    .number()
    .int()
    .refine((value) => [8, 25, 50].includes(value))
    .default(25),
});
