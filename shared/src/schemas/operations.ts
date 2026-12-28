import { z } from "zod";
export const markAdminTaskCompleteSchema = z.object({
  taskId: z.string().uuid("Task id is invalid."),
  projectId: z.string().uuid("Project id is invalid."),
});
export const updateAdminFeedbackStatusSchema = z.object({
  feedbackId: z.string().uuid("Feedback id is invalid."),
  status: z.enum(["reviewed", "resolved"]),
});
export const respondToFeedbackSchema = z.object({
  feedbackId: z.string().uuid("Feedback id is invalid."),
  adminResponse: z
    .string()
    .trim()
    .min(2, "Write a short response first.")
    .max(800, "Response should stay under 800 characters."),
});
export const taskIdSchema = z.object({
  taskId: z.string().uuid("Task id is invalid."),
});
export const taskUpdateSchema = taskIdSchema.extend({
  title: z.string().trim().min(1).max(160),
  description: z.string().trim().min(1).max(1200),
  dueDate: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/),
});
export const fileIdSchema = z.object({
  fileId: z.string().uuid("File id is invalid."),
});
export const paymentIdSchema = z.object({
  paymentId: z.string().uuid("Payment id is invalid."),
});
export const paymentVoidSchema = paymentIdSchema.extend({
  reason: z.string().trim().max(500).optional(),
});
export const feedbackIdSchema = z.object({
  feedbackId: z.string().uuid("Feedback id is invalid."),
});
export const approvalIdSchema = z.object({
  approvalId: z.string().uuid("Approval id is invalid."),
});
export const workspaceNameSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Workspace name must be at least 2 characters.")
    .max(80, "Workspace name must be 80 characters or less."),
});
export const approvalCancelSchema = approvalIdSchema.extend({
  reason: z.string().trim().max(500).optional(),
});
export const fileRenameSchema = fileIdSchema.extend({
  fileName: z.string().trim().min(1).max(255),
});
export const approvalStatusSchema = approvalIdSchema.extend({
  status: z.enum(["approved", "changes_requested"]),
});
