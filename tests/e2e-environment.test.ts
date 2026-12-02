import { afterEach, describe, expect, it, vi } from "vitest";
import {
  applicationEnvironment,
  appUrl,
  getE2EConfig,
} from "../e2e/support/environment";

const local = {
  E2E_SUPABASE_URL: "http://127.0.0.1:55421",
  E2E_DATABASE_URL:
    "postgresql://postgres:test-password@127.0.0.1:55422/postgres",
  E2E_SUPABASE_ANON_KEY: "local-anon-key",
  E2E_SUPABASE_SERVICE_ROLE_KEY: "local-service-key",
};

afterEach(() => vi.unstubAllEnvs());

describe("E2E environment safety boundary", () => {
  it("accepts only the dedicated local stack", () => {
    expect(getE2EConfig(local).supabaseUrl).toBe(local.E2E_SUPABASE_URL);
  });

  it.each([
    "https://project.supabase.co",
    "http://127.0.0.1:54321",
    "http://127.0.0.1:55421@production.example",
    "http://127.0.0.1:55421/",
  ])("rejects an unexpected Supabase endpoint: %s", (url) => {
    expect(() => getE2EConfig({ ...local, E2E_SUPABASE_URL: url })).toThrow(
      "dedicated local stack",
    );
  });

  it.each([
    "postgresql://postgres:password@production.example:55422/postgres",
    "postgresql://postgres:password@127.0.0.1:54322/postgres",
    "postgresql://postgres:password@127.0.0.1:55422/production",
    "postgresql://postgres:password@127.0.0.1:55422/postgres?host=production.example",
  ])("rejects an unexpected database: %s", (url) => {
    expect(() => getE2EConfig({ ...local, E2E_DATABASE_URL: url })).toThrow(
      "dedicated local database",
    );
  });

  it("does not fall back to application credentials", () => {
    expect(() =>
      getE2EConfig({
        NEXT_PUBLIC_SUPABASE_URL: "https://production.supabase.co",
        DATABASE_URL: "postgresql://production.example/postgres",
        SUPABASE_SERVICE_ROLE_KEY: "production-key",
      }),
    ).toThrow("Missing E2E_SUPABASE_URL");
  });

  it("overrides inherited database, Auth, telemetry, demo, and cron secrets for child processes", () => {
    for (const key of [
      "DATABASE_URL",
      "DIRECT_URL",
      "SUPABASE_SERVICE_ROLE_KEY",
      "NEXT_PUBLIC_SUPABASE_URL",
      "NEXT_PUBLIC_SUPABASE_ANON_KEY",
      "SENTRY_AUTH_TOKEN",
      "NEXT_PUBLIC_SENTRY_DSN",
      "ARCJET_KEY",
      "DEMO_OWNER_PASSWORD",
      "DEMO_CLIENT_PASSWORD",
      "CRON_SECRET",
    ]) {
      vi.stubEnv(key, "production-secret-sentinel");
    }
    const env = applicationEnvironment(getE2EConfig(local));
    expect(env.DATABASE_URL).toBe(local.E2E_DATABASE_URL);
    expect(env.DIRECT_URL).toBe(local.E2E_DATABASE_URL);
    expect(env.NEXT_PUBLIC_SUPABASE_URL).toBe(local.E2E_SUPABASE_URL);
    expect(env.SUPABASE_SERVICE_ROLE_KEY).toBe(
      local.E2E_SUPABASE_SERVICE_ROLE_KEY,
    );
    expect(env.NEXT_PUBLIC_SITE_URL).toBe(appUrl);
    expect(Object.values(env)).not.toContain("production-secret-sentinel");
  });
});
