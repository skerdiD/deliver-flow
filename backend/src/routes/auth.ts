import { Router } from "express";
import { demoSchema } from "../../../shared/src/schemas/auth.js";
import {
  loginSchema,
  signupSchema,
} from "../../../shared/src/domain/features/auth/auth-validation.js";
import {
  acceptInviteSchema,
  acceptSignedInInviteSchema,
} from "../../../shared/src/domain/features/invitations/validation.js";
import * as c from "../controllers/auth.js";
import { requireSession } from "../middleware/membership.js";
import { validateInput } from "../validation/input.js";

export function authRoutes() {
  const router = Router();
  router.get("/auth/session", c.session);
  router.post("/auth/login", validateInput(loginSchema), c.login);
  router.post("/auth/signup", validateInput(signupSchema), c.signup);
  router.post("/auth/demo", validateInput(demoSchema), c.demo);
  router.post("/auth/logout", c.logout);
  router.get(
    "/invitations/:token",
    validateInput(acceptSignedInInviteSchema, "query"),
    c.preview,
  );
  router.post(
    "/invitations/:token/register",
    validateInput(acceptInviteSchema),
    c.registerInvite,
  );
  router.post(
    "/invitations/:token/accept",
    requireSession,
    validateInput(acceptSignedInInviteSchema),
    c.acceptInvite,
  );
  return router;
}
