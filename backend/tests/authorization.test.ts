import express from "express";
import request from "supertest";
import { expect, it, vi } from "vitest";
import {
  requireProfile,
  requireRole,
} from "../src/middleware/authorization.js";
import { errorHandler } from "../src/middleware/errors.js";
import { AppError } from "../src/lib/app-error.js";

it("uses the validated identity instead of client-supplied role/workspace claims", async () => {
  const resolve = vi.fn().mockResolvedValue({
    userId: "verified",
    workspaceId: "trusted",
    role: "client",
  });
  const app = express();
  app.use(express.json(), (_req, res, next) => {
    res.locals.userId = "verified";
    next();
  });
  app.post(
    "/owner",
    requireProfile(resolve),
    requireRole("owner"),
    (_req, res) => res.sendStatus(204),
  );
  app.use(errorHandler);
  const response = await request(app)
    .post("/owner")
    .send({ role: "owner", workspaceId: "foreign" });
  expect(response.status).toBe(403);
  expect(response.body.error.code).toBe("ROLE_FORBIDDEN");
  expect(resolve).toHaveBeenCalledWith("verified");
});
it("requires authentication before resolving profiles", async () => {
  const resolve = vi.fn();
  const app = express();
  app.use(requireProfile(resolve), requireRole("owner"), errorHandler);
  expect((await request(app).get("/")).status).toBe(401);
  expect(resolve).not.toHaveBeenCalled();
});
it("preserves invalid-account service errors without granting access", async () => {
  const app = express();
  app.use((_req, res, next) => {
    res.locals.userId = "verified";
    next();
  });
  app.use(
    requireProfile(async () => {
      throw new AppError(403, "CLIENT_MISSING", "Account is not linked.");
    }),
  );
  app.use(errorHandler);
  const response = await request(app).get("/");
  expect(response.status).toBe(403);
  expect(response.body.error.code).toBe("CLIENT_MISSING");
});
it("permits the trusted matching role", async () => {
  const app = express();
  app.use((_req, res, next) => {
    res.locals.identity = {
      userId: "verified",
      workspaceId: "trusted",
      role: "owner",
    };
    next();
  });
  app.get("/", requireRole("owner"), (_req, res) => res.sendStatus(204));
  app.use(errorHandler);
  expect((await request(app).get("/")).status).toBe(204);
});
