import type { RequestHandler } from "express";
import { createSessionClient } from "./authentication.js";
import { runWithServiceContext } from "../lib/service-context.js";
import type { Environment } from "../config/env.js";
import type { Database } from "../db/index.js";

export function serviceContext(
  env: Environment,
  database: () => Database,
): RequestHandler {
  return (request, response, next) => {
    let session: ReturnType<typeof createSessionClient> | undefined;
    runWithServiceContext(
      {
        env,
        database,
        memo: new Map(),
        session: () =>
          (session ??= createSessionClient(env, request, response)),
      },
      next,
    );
  };
}
