import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { readFileSync } from "node:fs";
import { parse } from "dotenv";
import postgres from "postgres";
import {
  appUrl,
  databaseMarker,
  getE2EConfig,
} from "../e2e/support/environment";

const config = getE2EConfig();
const sql = postgres(config.databaseUrl, {
  max: 1,
  prepare: false,
  connect_timeout: 5,
});
try {
  const [marker] =
    await sql`select to_regnamespace(${databaseMarker}) is not null as prepared`;
  if (!marker.prepared)
    throw new Error(
      "Disposable database marker required for React browser tests.",
    );
} finally {
  await sql.end();
}
const require = createRequire(import.meta.url);
const clean = Object.fromEntries(
  Object.keys(parse(readFileSync("backend/.env.example"))).map((key) => [
    key,
    "",
  ]),
);
const env: NodeJS.ProcessEnv = {
  ...process.env,
  ...clean,
  NODE_ENV: "test",
  HOST: "127.0.0.1",
  PORT: "4000",
  FRONTEND_ORIGINS: appUrl,
  APP_URL: appUrl,
  DATABASE_URL: config.databaseUrl,
  SUPABASE_URL: config.supabaseUrl,
  SUPABASE_ANON_KEY: config.anonKey,
  SUPABASE_SERVICE_ROLE_KEY: config.serviceRoleKey,
  JSON_BODY_LIMIT_BYTES: "1048576",
  RATE_LIMIT_MAX: "10000",
  TRUST_PROXY_HOPS: "0",
};
const children: ReturnType<typeof spawn>[] = [];
function stop() {
  for (const child of children) child.kill();
}
process.on("SIGTERM", stop);
process.on("SIGINT", stop);
process.on("exit", stop);
function run(
  script: string,
  args: string[],
  cwd: string,
  environment: NodeJS.ProcessEnv,
) {
  const child = spawn(process.execPath, [script, ...args], {
    cwd,
    env: environment,
    stdio: "inherit",
    windowsHide: true,
  });
  children.push(child);
  child.on("exit", (code) => {
    stop();
    process.exitCode = code ?? 1;
  });
  return child;
}
run("dist/server.js", [], "backend", env);
const deadline = Date.now() + 30_000;
while (true) {
  try {
    if ((await fetch("http://127.0.0.1:4000/api/health")).ok) break;
  } catch {
    /* bounded local startup */
  }
  if (Date.now() > deadline) {
    stop();
    throw new Error("Local Express startup timed out.");
  }
  await new Promise((resolve) => setTimeout(resolve, 100));
}
run(
  join(dirname(require.resolve("vite/package.json")), "bin/vite.js"),
  ["preview", "--host", "127.0.0.1", "--port", "3210", "--strictPort"],
  "frontend",
  { ...process.env, VITE_API_BASE_URL: "", VITE_SENTRY_DSN: "" },
);
