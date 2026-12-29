import express from "express";
import request from "supertest";
import { describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { createApp } from "../src/app.js";
import { parseEnvironment } from "../src/config/env.js";
import { AppError } from "../src/lib/app-error.js";
import { errorHandler } from "../src/middleware/errors.js";
import { requestContext } from "../src/middleware/request-context.js";
import { validateBody } from "../src/validation/request.js";

function app(overrides = {}) {
  return createApp(
    parseEnvironment({ NODE_ENV: "test", ...overrides }),
    () => {},
  );
}
const origin = "http://localhost:5173";
describe("Express boundary", () => {
  it("serves liveness without accessing external services", async () => {
    const response = await request(app()).get("/api/health");
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: "ok", service: "deliverflow-api" });
    expect(response.headers["x-request-id"]).toMatch(/^[\da-f-]{36}$/);
    expect(response.headers["cache-control"]).toContain("no-store");
    expect(response.headers["x-frame-options"]).toBe("DENY");
    expect(response.headers["x-content-type-options"]).toBe("nosniff");
    expect(response.headers["x-powered-by"]).toBeUndefined();
  });
  it("uses consistent unknown-route errors without echoing sensitive paths", async () => {
    const response = await request(app()).get(
      "/invite/private-token?secret=hidden",
    );
    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe("NOT_FOUND");
    expect(JSON.stringify(response.body)).not.toMatch(/private-token|hidden/);
  });
  it("rejects malformed encoded route parameters with a safe client error", async () => {
    const server = express();
    server.get("/resource/:id", (_request, response) =>
      response.json({ ok: true }),
    );
    server.use(errorHandler);
    const response = await request(server).get("/resource/%E0%A4%A");
    expect(response.status).toBe(400);
    expect(response.body.error).toMatchObject({
      code: "INVALID_PATH",
      message: "Request path is invalid.",
    });
    expect(JSON.stringify(response.body)).not.toMatch(
      /decode|URIError|%E0|stack/,
    );
  });
  it("allows only exact configured origins, with credentials", async () => {
    const response = await request(app())
      .get("/api/health")
      .set("Origin", origin);
    expect(response.headers["access-control-allow-origin"]).toBe(origin);
    expect(response.headers["access-control-allow-credentials"]).toBe("true");
    const denied = await request(app())
      .get("/api/health")
      .set("Origin", `${origin}.evil.test`);
    expect(denied.status).toBe(403);
    expect(denied.headers["access-control-allow-origin"]).toBeUndefined();
  });
  it("supports allowed preflights", async () => {
    const response = await request(app())
      .options("/api/health")
      .set("Origin", origin)
      .set("Access-Control-Request-Method", "POST");
    expect(response.status).toBe(204);
    expect(response.headers["access-control-allow-headers"]).toContain(
      "X-Requested-With",
    );
  });
  it.each([
    {},
    { Origin: origin },
    { "X-Requested-With": "DeliverFlow" },
    { Origin: "https://evil.test", "X-Requested-With": "DeliverFlow" },
  ])(
    "rejects unsafe requests without both CSRF signals: %j",
    async (headers) => {
      const response = await request(app())
        .post("/api/health")
        .set(headers)
        .send({});
      expect(response.status).toBe(403);
    },
  );
  it("normalizes malformed and oversized JSON errors", async () => {
    const server = app({ JSON_BODY_LIMIT_BYTES: 64 });
    const invalid = await request(server)
      .post("/api/missing")
      .set("Origin", origin)
      .set("X-Requested-With", "DeliverFlow")
      .set("Content-Type", "application/json")
      .send('{"bad":');
    expect(invalid.status).toBe(400);
    expect(invalid.body.error.code).toBe("INVALID_JSON");
    const large = await request(server)
      .post("/api/missing")
      .set("Origin", origin)
      .set("X-Requested-With", "DeliverFlow")
      .send({ text: "a".repeat(100) });
    expect(large.status).toBe(413);
    expect(large.body.error.code).toBe("PAYLOAD_TOO_LARGE");
  });
  it("returns standardized rate-limit errors", async () => {
    const server = app({ RATE_LIMIT_MAX: 1 });
    await request(server).get("/api/health");
    const response = await request(server).get("/api/health");
    expect(response.status).toBe(429);
    expect(response.body.error.code).toBe("RATE_LIMITED");
  });
  it("logs no body, path, cookies or query data", async () => {
    const logger = vi.fn();
    await request(createApp(parseEnvironment({ NODE_ENV: "test" }), logger))
      .get("/invite/sensitive?token=private")
      .set("Cookie", "secret=private");
    expect(logger).toHaveBeenCalledOnce();
    expect(Object.keys(logger.mock.calls[0][0]).sort()).toEqual([
      "durationMs",
      "method",
      "requestId",
      "status",
    ]);
  });
});
describe("validation and central errors", () => {
  function boundary() {
    const server = express();
    server.use(
      requestContext(() => {}),
      express.json(),
    );
    server.post(
      "/validate",
      validateBody(z.object({ name: z.string().min(2) })),
      (req, res) => res.json(req.body),
    );
    server.get("/conflict", () => {
      throw new AppError(409, "CONFLICT", "Already answered.");
    });
    server.get("/failure", async () => {
      throw new Error("SQL password=secret");
    });
    server.use(errorHandler);
    return server;
  }
  it("returns field validation errors", async () => {
    const response = await request(boundary())
      .post("/validate")
      .send({ name: "a" });
    expect(response.status).toBe(422);
    expect(response.body.error.fields.name).toHaveLength(1);
  });
  it("strips unvalidated fields", async () => {
    const response = await request(boundary())
      .post("/validate")
      .send({ name: "Valid", role: "owner" });
    expect(response.body).toEqual({ name: "Valid" });
  });
  it("keeps typed conflicts and hides asynchronous internal errors", async () => {
    expect((await request(boundary()).get("/conflict")).status).toBe(409);
    const response = await request(boundary()).get("/failure");
    expect(response.status).toBe(500);
    expect(JSON.stringify(response.body)).not.toMatch(
      /SQL|password|secret|stack/,
    );
  });
});
describe("environment validation", () => {
  it("rejects partial authentication and wildcard origins", () => {
    expect(() =>
      parseEnvironment({ SUPABASE_URL: "http://localhost:55421" }),
    ).toThrow();
    expect(() => parseEnvironment({ FRONTEND_ORIGINS: "*" })).toThrow();
    expect(() =>
      parseEnvironment({ FRONTEND_ORIGINS: "https://example.com/" }),
    ).toThrow();
  });
  it("fails closed for incomplete production configuration without printing values", () => {
    expect(() =>
      parseEnvironment({
        NODE_ENV: "production",
        DATABASE_URL: "mysql://user:private@localhost/db",
      }),
    ).toThrow(/PostgreSQL/);
    try {
      parseEnvironment({ DATABASE_URL: "secret-value" });
    } catch (error) {
      expect(String(error)).not.toContain("secret-value");
    }
  });
});
