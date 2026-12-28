import { env } from "@/lib/env";
import * as Sentry from "@sentry/react";
import { scrubTelemetry } from "../../shared/src/observability";
Sentry.init({
  dsn: env.VITE_SENTRY_DSN,
  enabled: import.meta.env.PROD && Boolean(env.VITE_SENTRY_DSN),
  sendDefaultPii: false,
  tracesSampleRate: 0,
  beforeSend: scrubTelemetry,
});
