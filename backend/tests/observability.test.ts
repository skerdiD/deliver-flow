import { expect, it } from "vitest";
import { scrubTelemetry } from "../../shared/src/observability.js";
it("removes private data and exception values before monitoring delivery", () => {
  const result = scrubTelemetry({
    request: { url: "/invite/secret", headers: { cookie: "session" } },
    user: { email: "private@example.test" },
    extra: { body: "private feedback" },
    contexts: { secret: "key" },
    breadcrumbs: [{ message: "token" }],
    message: "password",
    exception: { values: [{ type: "Error", value: "SQL password=secret" }] },
  });
  expect(JSON.stringify(result)).not.toMatch(
    /secret|session|private|password|token/,
  );
  expect(result.exception.values[0]).toEqual({
    type: "Error",
    value: "[redacted]",
  });
});
