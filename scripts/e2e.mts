import { spawn } from "node:child_process";
import { writeFile } from "node:fs/promises";
import { parse } from "dotenv";
import postgres from "postgres";

import {
  applicationEnvironment,
  databaseMarker,
  getE2EConfig,
} from "../e2e/support/environment";

async function run(args: string[], env = process.env, capture = false) {
  // Launch npm's JS entry point directly, avoiding shell interpolation on Windows.
  const npm = process.env.npm_execpath;
  if (!npm) throw new Error("Use the npm scripts to run this helper.");
  return new Promise<string>((resolve, reject) => {
    const child = spawn(process.execPath, [npm, ...args], {
      env,
      stdio: capture ? ["ignore", "pipe", "pipe"] : "inherit",
      windowsHide: true,
    });
    let output = "";
    child.stdout?.on("data", (chunk) => {
      output += chunk;
    });
    child.stderr?.on("data", (chunk) => {
      // status output contains local credentials; never echo it.
      if (!capture) process.stderr.write(chunk);
    });
    const stop = () => child.kill("SIGTERM");
    process.once("SIGTERM", stop);
    process.once("SIGINT", stop);
    child.on("error", reject);
    child.on("exit", (code) => {
      process.removeListener("SIGTERM", stop);
      process.removeListener("SIGINT", stop);
      if (code === 0) resolve(output);
      else
        reject(
          new Error(
            `E2E command ${args.slice(0, 2).join(" ")} failed (exit ${code}).`,
          ),
        );
    });
  });
}

const cli = [
  "exec",
  "--yes",
  "--package=supabase@2.117.0",
  "--",
  "supabase",
  "--workdir",
  "e2e",
];

async function withDatabase<T>(action: (sql: postgres.Sql) => Promise<T>) {
  const config = getE2EConfig(); // Validate before opening any connection.
  const sql = postgres(config.databaseUrl, {
    max: 1,
    prepare: false,
    connect_timeout: 5,
  });
  try {
    return await action(sql);
  } finally {
    await sql.end();
  }
}

async function assertPrepared() {
  await withDatabase(async (sql) => {
    const [row] =
      await sql`select to_regnamespace(${databaseMarker}) is not null as prepared`;
    if (!row.prepared)
      throw new Error(
        "The E2E database is not marked as disposable. Run npm run e2e:db.",
      );
  });
}

async function main() {
  const command = process.argv[2];
  if (command === "db") {
    console.log("Starting the dedicated local Supabase stack...");
    await run([...cli, "start"], process.env, true);
    const status = parse(
      await run([...cli, "status", "-o", "env"], process.env, true),
    );
    const values = {
      E2E_SUPABASE_URL: status.API_URL,
      E2E_SUPABASE_ANON_KEY: status.ANON_KEY,
      E2E_SUPABASE_SERVICE_ROLE_KEY: status.SERVICE_ROLE_KEY,
      E2E_DATABASE_URL: status.DB_URL,
    };
    // Fail before saving or touching the schema if CLI points anywhere unexpected.
    getE2EConfig(values);
    await writeFile(
      ".env.e2e.local",
      Object.entries(values)
        .map(([key, value]) => `${key}=${JSON.stringify(value)}`)
        .join("\n") + "\n",
      { mode: 0o600 },
    );
    const fresh = await withDatabase(async (sql) => {
      const [row] =
        await sql`select to_regclass('public.projects') is not null as existing, to_regnamespace(${databaseMarker}) is not null as marked`;
      if (row.existing && !row.marked)
        throw new Error(
          "Refusing to bootstrap an existing, unmarked database.",
        );
      return !row.existing;
    });
    if (fresh) {
      await run(["run", "db:bootstrap:supabase"], applicationEnvironment());
      await withDatabase(async (sql) => {
        await sql`create schema ${sql(databaseMarker)}`;
      });
    }
    await assertPrepared();
    console.log(
      "Dedicated local E2E stack ready. Credentials saved to ignored .env.e2e.local.",
    );
    return;
  }
  if (command === "stop") {
    await run([...cli, "stop", "--no-backup"]);
    return;
  }
  await assertPrepared();
  const env = applicationEnvironment();
  if (command === "serve" || command === "build") {
    await run(["run", "legacy:build"], env);
    if (command === "serve")
      await run(
        [
          "run",
          "legacy:start",
          "--",
          "--hostname",
          "127.0.0.1",
          "--port",
          "3210",
        ],
        env,
      );
    return;
  }
  if (command === "integration") {
    await run(["run", "test:integration"], env);
    return;
  }
  if (command === "backend-integration") {
    const config = getE2EConfig();
    await run(
      ["run", "test:integration", "--workspace", "@deliverflow/backend"],
      {
        ...env,
        E2E_SUPABASE_URL: config.supabaseUrl,
        E2E_SUPABASE_ANON_KEY: config.anonKey,
        E2E_SUPABASE_SERVICE_ROLE_KEY: config.serviceRoleKey,
        E2E_DATABASE_URL: config.databaseUrl,
      },
    );
    return;
  }
  if (command === "rls") {
    await run(["run", "security:verify-rls"], env);
    return;
  }
  throw new Error(`Unknown E2E helper command: ${command}`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "E2E helper failed.");
  process.exitCode = 1;
});
