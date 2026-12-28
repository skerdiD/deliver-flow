import { z } from "zod";
export const demoSchema = z.object({ role: z.enum(["owner", "client"]) });
export const authenticatedSessionSchema = z.object({
  authenticated: z.literal(true),
  profile: z.object({
    id: z.string(),
    workspaceId: z.string(),
    email: z.string(),
    fullName: z.string().nullable(),
    avatarUrl: z.string().nullable(),
    role: z.enum(["owner", "client"]),
    createdAt: z.string(),
    updatedAt: z.string(),
  }),
  redirectTo: z.enum(["/admin/dashboard", "/client/overview"]),
});
export const sessionSchema = z.union([
  z.object({ authenticated: z.literal(false) }),
  authenticatedSessionSchema,
]);
export type SessionResult = z.infer<typeof sessionSchema>;
