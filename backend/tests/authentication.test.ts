import express from "express";
import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { requireAuthentication } from "../src/middleware/authentication.js";
import { errorHandler } from "../src/middleware/errors.js";
import { requestContext } from "../src/middleware/request-context.js";
import { parseEnvironment } from "../src/config/env.js";

const mocks = vi.hoisted(() => ({ getUser: vi.fn(), create: vi.fn() }));
vi.mock("@supabase/ssr", () => ({ createServerClient: mocks.create }));
beforeEach(() => {
  mocks.create.mockReset();
  mocks.getUser.mockReset();
  mocks.create.mockReturnValue({ auth: { getUser: mocks.getUser } });
});
function app(configured = true) {
  const server = express();
  server.use(requestContext(() => {}));
  server.get(
    "/private",
    requireAuthentication(
      parseEnvironment({
        NODE_ENV: "production",
        DATABASE_URL: "postgres://localhost/db",
        SUPABASE_URL: configured ? "https://local.test" : undefined,
        SUPABASE_ANON_KEY: configured ? "public" : undefined,
        SUPABASE_SERVICE_ROLE_KEY: "server",
        ARCJET_KEY: "local",
        FRONTEND_ORIGINS: "https://local.test",
      }),
    ),
    (_req, res) => res.json({ id: res.locals.userId }),
  );
  server.use(errorHandler);
  return server;
}
describe("server-validated Supabase identity", () => {
  it("rejects expired or revoked sessions", async () => {
    mocks.getUser.mockResolvedValue({
      data: { user: null },
      error: new Error("revoked"),
    });
    const response = await request(app())
      .get("/private")
      .set("Cookie", "sb-auth=forged");
    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe("AUTH_REQUIRED");
  });
  it("uses the verified identity and writes refreshed cookies with secure flags", async () => {
    mocks.getUser.mockResolvedValue({
      data: { user: { id: "verified-user" } },
      error: null,
    });
    mocks.create.mockImplementation((_url, _key, options) => {
      expect(options.cookies.getAll()).toEqual([
        { name: "sb-auth", value: "old" },
      ]);
      options.cookies.setAll([
        { name: "sb-auth", value: "refreshed", options: { maxAge: 100 } },
      ]);
      return { auth: { getUser: mocks.getUser } };
    });
    const response = await request(app())
      .get("/private")
      .set("Cookie", "sb-auth=old");
    expect(response.body).toEqual({ id: "verified-user" });
    const cookie = response.headers["set-cookie"][0];
    expect(cookie).toContain("HttpOnly");
    expect(cookie).toContain("Secure");
    expect(cookie).toContain("SameSite=Lax");
  });
  it("denies access when auth configuration is absent", async () => {
    const server = express();
    server.use(
      requireAuthentication(parseEnvironment({ NODE_ENV: "test" })),
      errorHandler,
    );
    expect((await request(server).get("/")).status).toBe(503);
    expect(mocks.create).not.toHaveBeenCalled();
  });
});
