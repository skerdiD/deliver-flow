import * as Sentry from "@sentry/node";
import { loadEnvironment } from "./config/env.js";
import { initializeMonitoring } from "./instrumentation.js";
import { createApp } from "./app.js";
import { createDatabase } from "./db/index.js";

const env = loadEnvironment();
initializeMonitoring(env);
const database = env.DATABASE_URL
  ? createDatabase(env.DATABASE_URL)
  : undefined;
const server = createApp(env, undefined, database?.db).listen(
  env.PORT,
  env.HOST,
  () => {
    console.info(`DeliverFlow API listening on ${env.HOST}:${env.PORT}`);
  },
);
server.requestTimeout = 30000;
server.headersTimeout = 15000;
server.on("error", () => {
  console.error("DeliverFlow API could not listen.");
  process.exitCode = 1;
});
let stopping = false;
async function shutdown() {
  if (stopping) return;
  stopping = true;
  const timeout = setTimeout(() => {
    server.closeAllConnections();
    process.exit(1);
  }, 10000);
  timeout.unref();
  server.close(async () => {
    try {
      await database?.close();
      await Sentry.close(2000);
    } catch {
      process.exitCode = 1;
    } finally {
      clearTimeout(timeout);
    }
  });
  server.closeIdleConnections();
}
process.once("SIGTERM", shutdown);
process.once("SIGINT", shutdown);
