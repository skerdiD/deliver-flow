// Deliberately omit payloads, identity, headers and breadcrumbs from telemetry.
// Signed URLs and invitation tokens may occur anywhere in event strings.
export function scrubTelemetry<
  T extends {
    request?: unknown;
    user?: unknown;
    extra?: unknown;
    contexts?: unknown;
    breadcrumbs?: unknown;
    message?: unknown;
    exception?: unknown;
  },
>(event: T): T {
  delete event.request;
  delete event.user;
  delete event.extra;
  delete event.contexts;
  delete event.breadcrumbs;
  delete event.message;
  if (
    event.exception &&
    typeof event.exception === "object" &&
    "values" in event.exception
  ) {
    const values: unknown = event.exception.values;
    if (Array.isArray(values)) {
      for (const item of values) {
        if (item && typeof item === "object" && "value" in item)
          item.value = "[redacted]";
      }
    }
  }
  return event;
}
