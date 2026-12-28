import { ApiError } from "@/api/client";
import { getSession } from "@/api/queries";
import { redirect } from "@/lib/navigation";
import type { Profile, UserRole } from "@/types/database";

import { updateQueryIdentity } from "@/lib/query-client";
const accountErrors: Record<string, string> = {
  PROFILE_MISSING: "profile_missing",
  CLIENT_MISSING: "client_missing",
  ROLE_INVALID: "role_invalid",
};
export async function readSession(allowInvalid = false) {
  try {
    return await getSession();
  } catch (error) {
    if (error instanceof ApiError && accountErrors[error.code]) {
      updateQueryIdentity(null);
      if (allowInvalid) return { authenticated: false as const };
      redirect(`/login?error=${accountErrors[error.code]}`);
    }
    if (error instanceof ApiError && error.status === 401)
      return { authenticated: false as const };
    throw error;
  }
}
export async function requireRole(
  role: UserRole,
  requestUrl = window.location.href,
): Promise<Profile> {
  const session = await readSession();
  if (!session.authenticated) {
    const url = new URL(requestUrl);
    redirect(`/login?next=${encodeURIComponent(url.pathname + url.search)}`);
  }
  if (session.profile.role !== role) redirect(session.redirectTo);
  const p = session.profile;
  return {
    id: p.id,
    workspace_id: p.workspaceId,
    email: p.email,
    full_name: p.fullName,
    avatar_url: p.avatarUrl,
    role: p.role,
    created_at: p.createdAt,
    updated_at: p.updatedAt,
  };
}
export async function redirectIfAuthenticated() {
  const session = await readSession(true);
  if (session.authenticated) redirect(session.redirectTo);
}
