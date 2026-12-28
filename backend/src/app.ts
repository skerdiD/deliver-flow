import express from "express";
import helmet from "helmet";
import cors from "cors";
import { rateLimit } from "express-rate-limit";
import type { Environment } from "./config/env.js";
import { AppError } from "./lib/app-error.js";
import {
  requestContext,
  writeRequestLog,
  type RequestLog,
} from "./middleware/request-context.js";
import { errorHandler, notFound } from "./middleware/errors.js";
import { arcjetProtection, csrfProtection } from "./middleware/security.js";
import { createRoutes } from "./routes/index.js";
import { createDatabase, type Database } from "./db/index.js";
import { serviceContext } from "./middleware/service-context.js";
import { paymentCronPath, requireCron } from "./middleware/cron.js";

export function createApp(
  env: Environment,
  logger: (entry: RequestLog) => void = writeRequestLog,
  database?: Database,
) {
  const app = express();
  let ownedDatabase: ReturnType<typeof createDatabase> | undefined;
  function resolveDatabase() {
    if (database) return database;
    if (!env.DATABASE_URL)
      throw new AppError(
        503,
        "DATABASE_UNAVAILABLE",
        "This service is temporarily unavailable.",
      );
    ownedDatabase ??= createDatabase(env.DATABASE_URL);
    return ownedDatabase.db;
  }
  app.locals.closeDatabase = async () => {
    await ownedDatabase?.close();
  };
  app.disable("x-powered-by");
  app.set("trust proxy", env.TRUST_PROXY_HOPS);
  app.use(requestContext(logger));
  app.use(
    helmet({
      frameguard: { action: "deny" },
      referrerPolicy: { policy: "strict-origin-when-cross-origin" },
      strictTransportSecurity:
        env.NODE_ENV === "production"
          ? { maxAge: 31536000, includeSubDomains: true }
          : false,
    }),
  );
  app.use((_request, response, next) => {
    response.setHeader(
      "Permissions-Policy",
      "camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()",
    );
    response.setHeader("Cache-Control", "no-store, max-age=0");
    next();
  });
  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || env.FRONTEND_ORIGINS.includes(origin))
          callback(null, true);
        else
          callback(
            new AppError(
              403,
              "ORIGIN_REJECTED",
              "Request origin is not allowed.",
            ),
          );
      },
      credentials: true,
      methods: ["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
      allowedHeaders: ["Content-Type", "X-Requested-With"],
      exposedHeaders: ["X-Request-Id"],
    }),
  );
  app.use(
    rateLimit({
      windowMs: 60000,
      limit: env.RATE_LIMIT_MAX,
      standardHeaders: "draft-8",
      legacyHeaders: false,
      handler: () => {
        throw new AppError(
          429,
          "RATE_LIMITED",
          "Too many requests. Please try again later.",
        );
      },
    }),
  );
  app.all(paymentCronPath, requireCron(env));
  app.use(csrfProtection(env.FRONTEND_ORIGINS, paymentCronPath));
  app.use(express.json({ limit: env.JSON_BODY_LIMIT_BYTES }));
  app.use(arcjetProtection(env));
  app.use(serviceContext(env, resolveDatabase));
  app.use("/api", createRoutes());
  app.use(notFound);
  app.use(errorHandler);
  return app;
}
