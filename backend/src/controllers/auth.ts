import { InvitePreviewSchema } from "../../../shared/src/schemas/responses.js";
import type { Request, Response } from "express";
import {
  demoSchema,
  sessionSchema,
  authenticatedSessionSchema,
} from "../../../shared/src/schemas/auth.js";
import {
  loginSchema,
  signupSchema,
} from "../../../shared/src/domain/features/auth/auth-validation.js";
import {
  acceptInviteSchema,
  acceptSignedInInviteSchema,
} from "../../../shared/src/domain/features/invitations/validation.js";
import { readInput } from "../validation/input.js";
import * as auth from "../services/auth/session.js";
import * as invitations from "../services/invitations/api.js";
import { getInvitePreview } from "../services/invitations/invite-data.js";
import { clearSessionCookies } from "../middleware/authentication.js";
import { getServiceContext } from "../lib/service-context.js";

export async function session(_request: Request, response: Response) {
  response.json(sessionSchema.parse(await auth.getSession()));
}
export async function login(_request: Request, response: Response) {
  response.json(
    authenticatedSessionSchema.parse(
      await auth.login(readInput(response, loginSchema)),
    ),
  );
}
export async function signup(_request: Request, response: Response) {
  response
    .status(201)
    .json(await auth.signup(readInput(response, signupSchema)));
}
export async function demo(_request: Request, response: Response) {
  response.json(
    authenticatedSessionSchema.parse(
      await auth.demoLogin(readInput(response, demoSchema).role),
    ),
  );
}
export async function logout(request: Request, response: Response) {
  const result = await auth.logout();
  clearSessionCookies(getServiceContext().env, request, response);
  response.json(result);
}
export async function preview(_request: Request, response: Response) {
  response.json(
    InvitePreviewSchema.parse(
      await getInvitePreview(
        readInput(response, acceptSignedInInviteSchema).token,
      ),
    ),
  );
}
export async function registerInvite(_request: Request, response: Response) {
  response
    .status(201)
    .json(await invitations.register(readInput(response, acceptInviteSchema)));
}
export async function acceptInvite(_request: Request, response: Response) {
  response.json(
    await invitations.accept(
      readInput(response, acceptSignedInInviteSchema).token,
    ),
  );
}
