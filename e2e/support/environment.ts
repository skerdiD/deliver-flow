import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { parse } from "dotenv";

export const appUrl = "http://127.0.0.1:3210";
export const databaseMarker = "deliverflow_e2e";

export function readE2EEnvironment() {
  const file = resolve(".env.e2e.local");
  let values: Record<string, string> = {};
  try {
    values = parse(readFileSync(file));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
  }
  return { ...values, ...process.env };
}

export function getE2EConfig(
  env: Record<string, string | undefined> = readE2EEnvironment(),
) {
  const required = (key: string) => {
    const value = env[key]?.trim();
    if (!value) {
      throw new Error(
        `Missing ${key}. Run npm run e2e:db first (see docs/e2e-testing.md).`,
      );
    }
    return value;
  };
  const supabaseUrl = required("E2E_SUPABASE_URL");
  const databaseUrl = required("E2E_DATABASE_URL");
  // Deliberately no remote/staging override and no application-env fallbacks.
  if (supabaseUrl !== "http://127.0.0.1:55421") {
    throw new Error(
      "E2E_SUPABASE_URL must be the dedicated local stack at http://127.0.0.1:55421.",
    );
  }
  const url = new URL(databaseUrl);
  if (
    !["postgres:", "postgresql:"].includes(url.protocol) ||
    url.hostname !== "127.0.0.1" ||
    url.port !== "55422" ||
    url.pathname !== "/postgres" ||
    url.search !== "" ||
    url.hash !== ""
  ) {
    throw new Error(
      "E2E_DATABASE_URL must address only the dedicated local database at 127.0.0.1:55422/postgres.",
    );
  }
  return {
    supabaseUrl,
    databaseUrl,
    anonKey: required("E2E_SUPABASE_ANON_KEY"),
    serviceRoleKey: required("E2E_SUPABASE_SERVICE_ROLE_KEY"),
  };
}

export function applicationEnvironment(
  config = getE2EConfig(),
): NodeJS.ProcessEnv {
  return {
    ...process.env,
    DATABASE_URL: config.databaseUrl,
    DIRECT_URL: config.databaseUrl,
    NEXT_PUBLIC_SUPABASE_URL: config.supabaseUrl,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: config.anonKey,
    SUPABASE_SERVICE_ROLE_KEY: config.serviceRoleKey,
    NEXT_PUBLIC_SITE_URL: appUrl,
    NEXT_PUBLIC_APP_URL: appUrl,
    // Empty values prevent Next/dotenv from loading personal .env.local values.
    ARCJET_KEY: "",
    NEXT_PUBLIC_SENTRY_DSN: "",
    SENTRY_DSN: "",
    SENTRY_AUTH_TOKEN: "",
    SENTRY_ORG: "",
    SENTRY_PROJECT: "",
    SENTRY_SUPPRESS_GLOBAL_ERROR_HANDLER_FILE_WARNING: "1",
    DEMO_OWNER_EMAIL: "",
    DEMO_OWNER_PASSWORD: "",
    DEMO_CLIENT_EMAIL: "",
    DEMO_CLIENT_PASSWORD: "",
    NOTIFICATIONS_CRON_SECRET: "",
    CRON_SECRET: "",
    NEXT_TELEMETRY_DISABLED: "1",
  };
}
