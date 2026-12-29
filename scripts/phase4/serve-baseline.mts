import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import postgres from "postgres";
import {
  applicationEnvironment,
  databaseMarker,
  getE2EConfig,
} from "../../e2e/support/environment";

const config = getE2EConfig();
const sql = postgres(config.databaseUrl, {
  max: 1,
  prepare: false,
  connect_timeout: 5,
});
try {
  const [marker] =
    await sql`select to_regnamespace(${databaseMarker}) is not null as prepared`;
  if (!marker.prepared) throw new Error("Disposable database marker required.");
} finally {
  await sql.end();
}
const require = createRequire(import.meta.url);
const child = spawn(
  process.execPath,
  [
    require.resolve("next/dist/bin/next"),
    "start",
    "--hostname",
    "127.0.0.1",
    "--port",
    "3211",
  ],
  {
    env: {
      ...applicationEnvironment(),
      NEXT_PUBLIC_APP_URL: "http://127.0.0.1:3211",
      NEXT_PUBLIC_SITE_URL: "http://127.0.0.1:3211",
    },
    stdio: "inherit",
    windowsHide: true,
  },
);
for (const signal of ["SIGINT", "SIGTERM"] as const)
  process.once(signal, () => child.kill(signal));
process.once("exit", () => child.kill());
child.once("exit", (code) => {
  process.exitCode = code ?? 1;
});
