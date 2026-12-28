import { z } from "zod";
export const uuidSchema = z.string().uuid();
export const approvalRequestSchema = z.object({
  title: z.string().trim().min(1).max(160),
  description: z.string().trim().min(1).max(1200),
  milestoneId: z.string().uuid().optional().or(z.literal("")),
});
export const paymentRecordSchema = z.object({
  amountDollars: z.coerce.number().positive().max(10_000_000),
  status: z.enum(["unpaid", "partial", "paid", "overdue"]),
  dueDate: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional()
    .or(z.literal("")),
  notes: z.string().trim().max(1000).optional(),
});
export const paymentStatusSchema = z.object({
  projectId: uuidSchema,
  paymentId: uuidSchema,
  status: z.enum(["unpaid", "partial", "paid", "overdue", "void"]),
});
export const projectFileCategorySchema = z.enum([
  "brief",
  "design",
  "document",
  "invoice",
  "deliverable",
  "other",
]);
