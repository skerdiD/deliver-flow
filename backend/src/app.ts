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

export function createApp(
  env: Environment,
  logger: (entry: RequestLog) => void = writeRequestLog,
) {
  const app = express();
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
  app.use(csrfProtection(env.FRONTEND_ORIGINS));
  app.use(express.json({ limit: env.JSON_BODY_LIMIT_BYTES }));
  app.use(arcjetProtection(env));
  app.use("/api", createRoutes());
  app.use(notFound);
  app.use(errorHandler);
  return app;
}
