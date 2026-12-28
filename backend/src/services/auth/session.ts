import type {
  LoginValues,
  SignupValues,
} from "../../../../shared/src/domain/features/auth/auth-validation.js";
import { createSupabaseServerClient } from "../../lib/supabase.js";
import { getServiceContext } from "../../lib/service-context.js";
import { getDemoCredentials } from "../../lib/demo.js";
import { AppError } from "../../lib/app-error.js";
import { getCurrentUser, requireCurrentProfile } from "./identity.js";
import { createOwnerSignupAction } from "./signup.js";

export async function getSession() {
  if (!(await getCurrentUser())) return { authenticated: false as const };
  const profile = await requireCurrentProfile();
  return {
    authenticated: true as const,
    profile: {
      id: profile.id,
      workspaceId: profile.workspace_id,
      email: profile.email,
      fullName: profile.full_name,
      avatarUrl: profile.avatar_url,
      role: profile.role,
      createdAt: profile.created_at,
      updatedAt: profile.updated_at,
    },
    redirectTo:
      profile.role === "owner" ? "/admin/dashboard" : "/client/overview",
  };
}
export async function login(values: LoginValues) {
  const { error } =
    await createSupabaseServerClient().auth.signInWithPassword(values);
  getServiceContext().memo.clear();
  if (error)
    throw new AppError(401, "INVALID_CREDENTIALS", "Invalid login credentials");
  return getSession();
}
export async function signup(values: SignupValues) {
  const result = await createOwnerSignupAction(values);
  if (!result.success)
    throw new AppError(
      result.message.includes("workspace") ? 503 : 409,
      result.message.includes("workspace")
        ? "ACCOUNT_SETUP_FAILED"
        : "ACCOUNT_EXISTS",
      result.message,
    );
  const { error } = await createSupabaseServerClient().auth.signInWithPassword({
    email: result.email,
    password: values.password,
  });
  getServiceContext().memo.clear();
  return {
    ...result,
    message: error
      ? "Your account is ready. Sign in with the password you just created."
      : "Workspace created.",
    redirectTo: error ? "/login" : "/admin/dashboard",
  };
}
export async function demoLogin(role: "owner" | "client") {
  const credentials = getDemoCredentials(role);
  const supabase = createSupabaseServerClient();
  const { data, error } = await supabase.auth.signInWithPassword(credentials);
  getServiceContext().memo.clear();
  if (error || !data.user)
    throw new AppError(
      401,
      "DEMO_SIGNIN_FAILED",
      "Demo sign-in failed. Please try again.",
    );
  if (data.user.email?.toLowerCase() !== credentials.email) {
    await supabase.auth.signOut();
    throw new AppError(
      401,
      "DEMO_SIGNIN_FAILED",
      "Demo sign-in failed. Please try again.",
    );
  }
  return getSession();
}
export async function logout() {
  const { error } = await createSupabaseServerClient().auth.signOut();
  getServiceContext().memo.clear();
  if (error && error.status !== 401 && error.status !== 403)
    throw new AppError(
      503,
      "SIGNOUT_FAILED",
      "We could not sign you out. Please try again.",
    );
  return { success: true, message: "Signed out.", redirectTo: "/login" };
}
