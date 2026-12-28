import { AppError } from "../../lib/app-error.js";
import { getServiceContext } from "../../lib/service-context.js";
import { createSupabaseServerClient } from "../../lib/supabase.js";
import {
  acceptClientInvite,
  acceptClientInviteWithPassword,
  type AcceptInviteResult,
} from "./invite-data.js";

function checkResult(result: AcceptInviteResult) {
  if (result.success) return;
  const message = result.message;
  if (message.includes("already been used"))
    throw new AppError(409, "INVITE_ALREADY_USED", message);
  if (message.includes("expired"))
    throw new AppError(422, "INVITE_EXPIRED", message);
  if (message.includes("different email"))
    throw new AppError(403, "INVITE_EMAIL_MISMATCH", message);
  if (message.includes("client account"))
    throw new AppError(403, "ROLE_FORBIDDEN", message);
  if (
    message.includes("already") ||
    message.includes("Sign in instead") ||
    message.includes("create this account")
  )
    throw new AppError(409, "ACCOUNT_CONFLICT", message);
  if (message.includes("finish setting"))
    throw new AppError(503, "ACCOUNT_SETUP_FAILED", message);
  throw new AppError(422, "INVITE_INVALID", message);
}
export async function register(input: { token: string; password: string }) {
  const result = await acceptClientInviteWithPassword(input);
  checkResult(result);
  if (!result.email)
    throw new AppError(
      500,
      "INTERNAL_ERROR",
      "Account setup could not be completed.",
    );
  const { error } = await createSupabaseServerClient().auth.signInWithPassword({
    email: result.email,
    password: input.password,
  });
  getServiceContext().memo.clear();
  return {
    ...result,
    ...(error
      ? {
          message:
            "Your account is ready. Sign in with the password you just created.",
        }
      : {}),
    redirectTo: error ? "/login" : "/client/overview",
  };
}
export async function accept(token: string) {
  const result = await acceptClientInvite(token);
  checkResult(result);
  getServiceContext().memo.clear();
  return { ...result, redirectTo: "/client/overview" };
}
