import { describe, expect, it } from "vitest";
import { parseEnvironment } from "../src/config/env.js";
describe("migrated service configuration", () => {
  it("retains defaults for unset and deliberately empty optional settings", () => {
    const env = parseEnvironment({
      PROJECT_FILE_MAX_UPLOAD_BYTES: "",
      PROJECT_FILE_SIGNED_URL_TTL_SECONDS: "",
      PROJECT_FILE_WORKSPACE_QUOTA_BYTES: "",
      NOTIFICATION_PAYMENT_DUE_WINDOW_DAYS: "",
    });
    expect(env).toMatchObject({
      PROJECT_FILE_MAX_UPLOAD_BYTES: 26214400,
      PROJECT_FILE_SIGNED_URL_TTL_SECONDS: 120,
      PROJECT_FILE_WORKSPACE_QUOTA_BYTES: 1073741824,
      NOTIFICATION_PAYMENT_DUE_WINDOW_DAYS: 3,
    });
  });
  it.each([59, 301])(
    "rejects signed lifetimes beyond the existing bounds: %s",
    (value) => {
      expect(() =>
        parseEnvironment({ PROJECT_FILE_SIGNED_URL_TTL_SECONDS: value }),
      ).toThrow("PROJECT_FILE_SIGNED_URL_TTL_SECONDS");
    },
  );
  it("only generates invitations for a configured trusted origin", () => {
    expect(() =>
      parseEnvironment({ APP_URL: "https://attacker.test" }),
    ).toThrow("App URL must be an allowed exact frontend origin");
    expect(parseEnvironment({ APP_URL: "http://localhost:5173" }).APP_URL).toBe(
      "http://localhost:5173",
    );
  });
});
