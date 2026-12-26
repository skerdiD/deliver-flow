import { z } from "zod";

export const apiErrorSchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    fields: z.record(z.string(), z.array(z.string())).optional(),
    requestId: z.string().optional(),
  }),
});
export type ApiErrorResponse = z.infer<typeof apiErrorSchema>;
export type FieldErrors = NonNullable<ApiErrorResponse["error"]["fields"]>;
export const healthSchema = z.object({
  status: z.literal("ok"),
  service: z.literal("deliverflow-api"),
});
export type HealthResponse = z.infer<typeof healthSchema>;
