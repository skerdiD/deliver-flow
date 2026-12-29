import { z } from "zod";
const optionalUrl = z.preprocess(
  (value) => (value === "" ? undefined : value),
  z.httpUrl().optional(),
);
const schema = z.object({
  VITE_API_BASE_URL: z
    .string()
    .default("/api")
    .refine((value) => {
      if (
        value.startsWith("/") &&
        !value.startsWith("//") &&
        !/[\\?#]/.test(value)
      )
        return true;
      try {
        const url = new URL(value);
        return (
          ["http:", "https:"].includes(url.protocol) &&
          !url.username &&
          !url.password &&
          !url.search &&
          !url.hash
        );
      } catch {
        return false;
      }
    }, "Use a root-relative path or HTTP URL without credentials"),
  VITE_SITE_URL: z.httpUrl().default("http://localhost:5173"),
  VITE_SUPABASE_URL: optionalUrl,
  VITE_SUPABASE_ANON_KEY: z.string().optional(),
  VITE_SENTRY_DSN: optionalUrl,
});
export function parsePublicEnvironment(input: Record<string, unknown>) {
  const result = schema.safeParse(input);
  if (!result.success)
    throw new Error(
      `Invalid public configuration: ${result.error.issues.map((issue) => issue.path.join(".")).join(", ")}`,
    );
  return result.data;
}
// Refer to public keys individually: passing import.meta.env as a whole makes
// Vite embed unknown VITE_ values before the runtime schema can discard them.
export const env = parsePublicEnvironment({
  VITE_API_BASE_URL: import.meta.env.VITE_API_BASE_URL,
  VITE_SITE_URL: import.meta.env.VITE_SITE_URL,
  VITE_SUPABASE_URL: import.meta.env.VITE_SUPABASE_URL,
  VITE_SUPABASE_ANON_KEY: import.meta.env.VITE_SUPABASE_ANON_KEY,
  VITE_SENTRY_DSN: import.meta.env.VITE_SENTRY_DSN,
});
