import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { readFile, writeFile } from "node:fs/promises";
import { parse } from "dotenv";
import postgres from "postgres";
import { chromium } from "@playwright/test";
import { databaseMarker, getE2EConfig } from "../../e2e/support/environment";

const config = getE2EConfig();
const sql = postgres(config.databaseUrl, {
  max: 1,
  prepare: false,
  connect_timeout: 5,
});
try {
  const [marker] =
    await sql`select to_regnamespace(${databaseMarker}) is not null as prepared`;
  assert.equal(marker.prepared, true);
} finally {
  await sql.end();
}
const require = createRequire(import.meta.url);
const cleared = Object.fromEntries(
  Object.keys(parse(await readFile("backend/.env.example", "utf8"))).map(
    (key) => [key, ""],
  ),
);
const environment: NodeJS.ProcessEnv = {
  ...process.env,
  ...cleared,
  NODE_ENV: "test",
  HOST: "127.0.0.1",
  PORT: "4000",
  FRONTEND_ORIGINS: "http://127.0.0.1:5173",
  APP_URL: "http://127.0.0.1:5173",
  DATABASE_URL: config.databaseUrl,
  SUPABASE_URL: config.supabaseUrl,
  SUPABASE_ANON_KEY: config.anonKey,
  SUPABASE_SERVICE_ROLE_KEY: config.serviceRoleKey,
  JSON_BODY_LIMIT_BYTES: "1048576",
  RATE_LIMIT_MAX: "10000",
  TRUST_PROXY_HOPS: "0",
};
const children: ReturnType<typeof spawn>[] = [];
function start(
  script: string,
  args: string[],
  cwd: string,
  env: NodeJS.ProcessEnv,
) {
  const child = spawn(process.execPath, [script, ...args], {
    cwd,
    env,
    stdio: "ignore",
    windowsHide: true,
  });
  children.push(child);
  return child;
}
function stop() {
  for (const child of children) child.kill();
}
process.once("exit", stop);
process.once("SIGINT", stop);
process.once("SIGTERM", stop);
try {
  start("--import", ["tsx", "src/server.ts"], "backend", environment);
  start(
    join(dirname(require.resolve("vite/package.json")), "bin/vite.js"),
    ["--host", "127.0.0.1", "--port", "5173", "--strictPort"],
    "frontend",
    { ...process.env, VITE_API_BASE_URL: "/api", VITE_SENTRY_DSN: "" },
  );
  const deadline = Date.now() + 45_000;
  while (true) {
    try {
      if ((await fetch("http://127.0.0.1:5173/api/health")).ok) break;
    } catch {
      /* bounded loopback startup */
    }
    assert.ok(Date.now() < deadline, "Development startup timed out");
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  const health = await fetch("http://127.0.0.1:5173/api/health");
  assert.equal((await health.json()).service, "deliverflow-api");
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto("http://127.0.0.1:5173/login");
    await page.getByLabel("Email address", { exact: true }).waitFor();
    await page.goto("http://127.0.0.1:5173/admin/projects");
    await page.waitForURL(
      (url) =>
        url.pathname === "/login" &&
        url.searchParams.get("next") === "/admin/projects",
    );
    assert.deepEqual(errors, []);
    const evidence = {
      verifiedAt: new Date().toISOString(),
      checks: [
        "Express TypeScript entrypoint starts independently",
        "Vite development server starts independently",
        "same-origin development API proxy",
        "login renders without page errors",
        "direct protected deep link preserves next",
      ],
      pageErrors: errors,
    };
    await writeFile(
      "docs/migration/evidence/phase4/development-smoke.json",
      JSON.stringify(evidence, null, 2) + "\n",
    );
    console.log(JSON.stringify(evidence));
  } finally {
    await browser.close();
  }
} finally {
  stop();
}
