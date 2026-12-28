import { config } from "dotenv";
import { z } from "zod";

const optionalText = z.preprocess(
  (value) => (value === "" ? undefined : value),
  z.string().trim().min(1).optional(),
);
const optionalUrl = z.preprocess(
  (value) => (value === "" ? undefined : value),
  z.url().optional(),
);
const defaultedNumber = (schema: z.ZodType<number>) =>
  z.preprocess((value) => (value === "" ? undefined : value), schema);
const envSchema = z
  .object({
    NODE_ENV: z
      .enum(["development", "test", "production"])
      .default("development"),
    HOST: z.string().default("127.0.0.1"),
    PORT: z.coerce.number().int().min(1).max(65535).default(4000),
    FRONTEND_ORIGINS: z
      .string()
      .default("http://localhost:5173,http://127.0.0.1:5173")
      .transform((value) => value.split(",").map((origin) => origin.trim()))
      .pipe(
        z
          .array(
            z.url().refine((value) => {
              const url = new URL(value);
              return (
                ["http:", "https:"].includes(url.protocol) &&
                url.origin === value
              );
            }, "Use exact HTTP origins without trailing slashes"),
          )
          .min(1),
      ),
    JSON_BODY_LIMIT_BYTES: z.coerce
      .number()
      .int()
      .positive()
      .max(10485760)
      .default(1048576),
    RATE_LIMIT_MAX: z.coerce.number().int().positive().default(120),
    TRUST_PROXY_HOPS: z.coerce.number().int().min(0).max(10).default(0),
    DATABASE_URL: optionalUrl,
    SUPABASE_URL: optionalUrl,
    SUPABASE_ANON_KEY: optionalText,
    SUPABASE_SERVICE_ROLE_KEY: optionalText,
    APP_URL: optionalUrl,
    NOTIFICATIONS_CRON_SECRET: optionalText,
    CRON_SECRET: optionalText,
    NOTIFICATION_PAYMENT_DUE_WINDOW_DAYS: defaultedNumber(
      z.coerce.number().int().min(1).max(30).default(3),
    ),
    PROJECT_FILE_MAX_UPLOAD_BYTES: defaultedNumber(
      z.coerce.number().int().positive().default(26214400),
    ),
    PROJECT_FILE_SIGNED_URL_TTL_SECONDS: defaultedNumber(
      z.coerce.number().int().min(60).max(300).default(120),
    ),
    PROJECT_FILE_WORKSPACE_QUOTA_BYTES: defaultedNumber(
      z.coerce.number().int().positive().default(1073741824),
    ),
    ARCJET_KEY: optionalText,
    SENTRY_DSN: optionalUrl,
  })
  .superRefine((env, context) => {
    const keys = ["SUPABASE_URL", "SUPABASE_ANON_KEY"] as const;
    if (keys.some((key) => env[key]) && keys.some((key) => !env[key])) {
      context.addIssue({
        code: "custom",
        message: "Supabase URL and public key must be configured together",
      });
    }
    if (
      env.DATABASE_URL &&
      !["postgres:", "postgresql:"].includes(new URL(env.DATABASE_URL).protocol)
    ) {
      context.addIssue({
        code: "custom",
        path: ["DATABASE_URL"],
        message: "PostgreSQL URL required",
      });
    }
    if (
      env.SUPABASE_URL &&
      !["http:", "https:"].includes(new URL(env.SUPABASE_URL).protocol)
    ) {
      context.addIssue({
        code: "custom",
        path: ["SUPABASE_URL"],
        message: "HTTP Supabase URL required",
      });
    }
    if (
      env.APP_URL &&
      (!env.FRONTEND_ORIGINS.includes(env.APP_URL) ||
        new URL(env.APP_URL).origin !== env.APP_URL)
    ) {
      context.addIssue({
        code: "custom",
        path: ["APP_URL"],
        message: "App URL must be an allowed exact frontend origin",
      });
    }
    if (env.NODE_ENV === "production") {
      for (const key of [
        "DATABASE_URL",
        "SUPABASE_URL",
        "SUPABASE_ANON_KEY",
        "SUPABASE_SERVICE_ROLE_KEY",
        "ARCJET_KEY",
      ] as const) {
        if (!env[key])
          context.addIssue({
            code: "custom",
            path: [key],
            message: "Required in production",
          });
      }
      if (
        env.FRONTEND_ORIGINS.some((origin) => !origin.startsWith("https://"))
      ) {
        context.addIssue({
          code: "custom",
          path: ["FRONTEND_ORIGINS"],
          message: "Production origins require HTTPS",
        });
      }
    }
  });
export type Environment = z.infer<typeof envSchema>;
export function parseEnvironment(input: Record<string, unknown>): Environment {
  const parsed = envSchema.safeParse(input);
  if (!parsed.success) {
    // Never include received values or URLs containing passwords in errors.
    throw new Error(
      `Invalid backend configuration: ${parsed.error.issues.map((issue) => `${issue.path.join(".") || "environment"}: ${issue.message}`).join("; ")}`,
    );
  }
  return parsed.data;
}
export function loadEnvironment(): Environment {
  config({ path: ".env", quiet: true });
  return parseEnvironment(process.env);
}
