import { and, eq, isNull } from "drizzle-orm";
import { clients, profiles } from "../../../src/db/schema.js";
import type { Database } from "../db/index.js";
import { AppError } from "../lib/app-error.js";

export type Identity = {
  userId: string;
  workspaceId: string;
  role: "owner" | "client";
};

export async function getIdentity(
  database: Database,
  userId: string,
): Promise<Identity> {
  const [profile] = await database
    .select({
      id: profiles.id,
      workspaceId: profiles.workspaceId,
      role: profiles.role,
    })
    .from(profiles)
    .where(eq(profiles.id, userId))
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
    const [client] = await database
      .select({ id: clients.id })
      .from(clients)
      .where(
        and(
          eq(clients.profileId, userId),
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
    userId: profile.id,
    workspaceId: profile.workspaceId,
    role: profile.role,
  };
}
