import { and, eq, isNull } from "drizzle-orm";
import { clients, profiles } from "../../../../src/db/schema.js";
import type {
  Profile,
  UserRole,
} from "../../../../shared/src/domain/types/database.js";
import { getDatabase, requestMemo } from "../../lib/service-context.js";
import { createSupabaseServerClient } from "../../lib/supabase.js";
import { AppError } from "../../lib/app-error.js";

export const getCurrentUser = requestMemo(async () => {
  const { data, error } = await createSupabaseServerClient().auth.getUser();
  if (error || !data.user) return null;
  return data.user;
});

export const requireCurrentProfile = requestMemo(async (): Promise<Profile> => {
  const user = await getCurrentUser();
  if (!user)
    throw new AppError(401, "AUTH_REQUIRED", "Please sign in to continue.");
  const [profile] = await getDatabase()
    .select()
    .from(profiles)
    .where(eq(profiles.id, user.id))
    .limit(1);
  if (!profile)
    throw new AppError(
      403,
      "PROFILE_MISSING",
      "Your account profile is not ready yet.",
    );
  if (profile.role !== "owner" && profile.role !== "client")
    throw new AppError(
      403,
      "ROLE_INVALID",
      "We could not confirm your account role.",
    );
  if (profile.role === "client") {
    const [client] = await getDatabase()
      .select({ id: clients.id })
      .from(clients)
      .where(
        and(
          eq(clients.profileId, user.id),
          eq(clients.workspaceId, profile.workspaceId),
          eq(clients.status, "active"),
          isNull(clients.archivedAt),
          isNull(clients.deletedAt),
        ),
      )
      .limit(1);
    if (!client)
      throw new AppError(
        403,
        "CLIENT_MISSING",
        "Your account is not linked to an active client yet.",
      );
  }
  return {
    id: profile.id,
    workspace_id: profile.workspaceId,
    email: profile.email,
    full_name: profile.fullName,
    avatar_url: profile.avatarUrl,
    role: profile.role,
    created_at: profile.createdAt.toISOString(),
    updated_at: profile.updatedAt.toISOString(),
  };
});

export async function getCurrentProfile() {
  if (!(await getCurrentUser())) return null;
  return requireCurrentProfile();
}
export async function requireRole(role: UserRole) {
  const profile = await requireCurrentProfile();
  if (profile.role !== role)
    throw new AppError(
      403,
      "ROLE_FORBIDDEN",
      "You do not have access to this area.",
    );
  return profile;
}
export async function requireOwnerRole() {
  return requireRole("owner");
}
export async function requireAdminWorkspace() {
  const profile = await requireOwnerRole();
  return { profile, workspaceId: profile.workspace_id };
}
