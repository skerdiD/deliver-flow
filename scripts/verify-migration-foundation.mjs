import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { parse } from "dotenv";
import { chromium } from "@playwright/test";

const require = createRequire(import.meta.url);
const clean = Object.fromEntries(
  Object.keys(parse(readFileSync("backend/.env.example"))).map((key) => [
    key,
    "",
  ]),
);
const backendEnv = {
  ...process.env,
  ...clean,
  NODE_ENV: "test",
  HOST: "127.0.0.1",
  PORT: "4000",
  JSON_BODY_LIMIT_BYTES: "1048576",
  RATE_LIMIT_MAX: "120",
  TRUST_PROXY_HOPS: "0",
  FRONTEND_ORIGINS: "http://127.0.0.1:5173",
  // Public session restoration requires configuration but no network call when
  // there is no cookie. These deliberately unusable local values grant no access.
  SUPABASE_URL: "http://127.0.0.1:55421",
  SUPABASE_ANON_KEY: "foundation-anonymous-no-access",
};
const children = [];
let browser;
function launch(script, args, cwd, env) {
  let output = "";
  const child = spawn(process.execPath, [script, ...args], {
    cwd,
    env,
    stdio: ["ignore", "pipe", "pipe"],
    windowsHide: true,
  });
  child.stdout.on("data", (data) => {
    output += data;
  });
  child.stderr.on("data", (data) => {
    output += data;
  });
  children.push(child);
  child.once("error", (error) => {
    console.error(error.message);
  });
  return { child, output: () => output };
}
async function ready(url, process) {
  const deadline = Date.now() + 20000;
  while (Date.now() < deadline) {
    if (process.child.exitCode !== null)
      throw new Error(`Server exited early: ${process.output()}`);
    try {
      const response = await fetch(url);
      if (response.ok) return response;
    } catch {
      /* startup is bounded */
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error(`Server startup timed out: ${process.output()}`);
}
try {
  for (const url of [
    "http://127.0.0.1:4000/api/health",
    "http://127.0.0.1:5173",
  ]) {
    try {
      await fetch(url);
      throw new Error(`Port already in use: ${new URL(url).port}`);
    } catch (error) {
      if (error instanceof Error && error.message.startsWith("Port already"))
        throw error;
    }
  }
  const backend = launch("dist/server.js", [], "backend", backendEnv);
  const health = await ready("http://127.0.0.1:4000/api/health", backend);
  assert.deepEqual(await health.json(), {
    status: "ok",
    service: "deliverflow-api",
  });
  const frontend = launch(
    join(dirname(require.resolve("vite/package.json")), "bin/vite.js"),
    ["preview", "--host", "127.0.0.1", "--port", "5173", "--strictPort"],
    "frontend",
    { ...process.env, VITE_SENTRY_DSN: "" },
  );
  await ready("http://127.0.0.1:5173", frontend);
  browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.route("**/*", (route) => {
    const url = new URL(route.request().url());
    return ["http://127.0.0.1:5173", "http://127.0.0.1:4000"].includes(
      url.origin,
    ) || ["blob:", "data:"].includes(url.protocol)
      ? route.continue()
      : route.abort();
  });
  await page.goto("http://127.0.0.1:5173", { waitUntil: "networkidle" });
  assert.equal(await page.title(), "Client delivery, made clear | DeliverFlow");
  assert.equal(await page.locator("#root").count(), 1);
  assert.equal(
    await page.evaluate(() =>
      getComputedStyle(document.documentElement)
        .getPropertyValue("--primary")
        .trim(),
    ),
    "221.2 83.2% 53.3%",
  );
  const proxy = await page.evaluate(async () => {
    const response = await fetch("/api/health", { credentials: "include" });
    return { status: response.status, body: await response.json() };
  });
  assert.equal(proxy.status, 200);
  assert.equal(proxy.body.status, "ok");
  const logo = await page.request.get(
    "http://127.0.0.1:5173/deliverflow-logo.svg",
  );
  assert.equal(logo.status(), 200);
  const favicon = await page.request.get("http://127.0.0.1:5173/favicon.ico");
  assert.deepEqual(await favicon.body(), readFileSync("src/app/favicon.ico"));
  assert.deepEqual(errors, []);
  const result = {
    verifiedAt: new Date().toISOString(),
    checks: [
      "independent built Express startup",
      "HTTP health response",
      "independent Vite preview startup",
      "React mount without browser errors",
      "existing CSS token",
      "same-origin API proxy",
      "original logo URL",
      "byte-identical favicon",
    ],
    browser: await browser.version(),
  };
  if (process.platform !== "win32") {
    const exit = once(backend.child, "exit");
    backend.child.kill("SIGTERM");
    await Promise.race([
      exit,
      new Promise((_, reject) => {
        const timer = setTimeout(
          () => reject(new Error("Shutdown timeout")),
          12000,
        );
        timer.unref();
      }),
    ]);
    assert.equal(backend.child.exitCode, 0);
    result.checks.push("SIGTERM graceful process exit");
  } else
    result.shutdownLimitation =
      "Windows child.kill terminates without POSIX SIGTERM delivery; application shutdown callback is not verified here.";
  mkdirSync("docs/migration/evidence", { recursive: true });
  writeFileSync(
    "docs/migration/evidence/phase3-foundation-smoke.json",
    JSON.stringify(result, null, 2) + "\n",
  );
  console.log(JSON.stringify(result, null, 2));
} finally {
  await browser?.close();
  for (const child of children) if (child.exitCode === null) child.kill();
}
