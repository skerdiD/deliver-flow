import * as Sentry from "@sentry/node";
import { scrubTelemetry } from "../../shared/src/observability.js";
import type { Environment } from "./config/env.js";
export function initializeMonitoring(env: Environment) {
  Sentry.init({
    dsn: env.SENTRY_DSN,
    enabled: env.NODE_ENV === "production" && Boolean(env.SENTRY_DSN),
    sendDefaultPii: false,
    tracesSampleRate: 0,
    beforeSend: scrubTelemetry,
  });
}
