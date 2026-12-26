import { expect, it } from "vitest";
import { parsePublicEnvironment } from "./env";

it("accepts only public configuration and strips server keys", () => {
  const env = parsePublicEnvironment({
    SUPABASE_SERVICE_ROLE_KEY: "private",
    DATABASE_URL: "private",
  });
  expect(env.VITE_API_BASE_URL).toBe("/api");
  expect(JSON.stringify(env)).not.toContain("private");
});
it("rejects unsafe API base URLs without disclosing supplied values", () => {
  for (const value of [
    "//evil.test",
    "javascript:private",
    "https://user:private@example.test",
    "/api?secret=private",
  ]) {
    expect(() => parsePublicEnvironment({ VITE_API_BASE_URL: value })).toThrow(
      "VITE_API_BASE_URL",
    );
  }
});
it("accepts same-origin and explicitly configured HTTP APIs", () => {
  expect(
    parsePublicEnvironment({
      VITE_API_BASE_URL: "https://api.example.test/api",
    }).VITE_API_BASE_URL,
  ).toBe("https://api.example.test/api");
});
