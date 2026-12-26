import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { parse } from "dotenv";

const require = createRequire(import.meta.url);
// Explicit empty values prevent Next from loading personal .env.local secrets.
const cleared = Object.fromEntries(
  Object.keys(
    parse(readFileSync(new URL("../.env.example", import.meta.url))),
  ).map((key) => [key, ""]),
);
const env = {
  ...process.env,
  ...cleared,
  DATABASE_URL: "postgresql://postgres:postgres@127.0.0.1:55422/postgres",
  DIRECT_URL: "postgresql://postgres:postgres@127.0.0.1:55422/postgres",
  NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:55421",
  NEXT_PUBLIC_SUPABASE_ANON_KEY: "local-baseline-no-credentials",
  NEXT_PUBLIC_SITE_URL: "http://127.0.0.1:3210",
  NEXT_PUBLIC_APP_URL: "http://127.0.0.1:3210",
  PROJECT_FILE_MAX_UPLOAD_BYTES: "26214400",
  PROJECT_FILE_SIGNED_URL_TTL_SECONDS: "120",
  PROJECT_FILE_WORKSPACE_QUOTA_BYTES: "1073741824",
  CRON_SECRET: "",
  NOTIFICATIONS_CRON_SECRET: "",
  SENTRY_DSN: "",
  NEXT_TELEMETRY_DISABLED: "1",
  SENTRY_SUPPRESS_GLOBAL_ERROR_HANDLER_FILE_WARNING: "1",
};
const mode = process.argv[2] ?? "dev";
if (!["dev", "build", "start"].includes(mode))
  throw new Error("Unknown baseline mode");
const args =
  mode === "build"
    ? [mode]
    : [mode, "--hostname", "127.0.0.1", "--port", "3210"];
const child = spawn(
  process.execPath,
  [require.resolve("next/dist/bin/next"), ...args],
  {
    env,
    stdio: "inherit",
    windowsHide: true,
  },
);
for (const signal of ["SIGINT", "SIGTERM"])
  process.once(signal, () => child.kill(signal));
child.once("exit", (code) => {
  process.exitCode = code ?? 1;
});
