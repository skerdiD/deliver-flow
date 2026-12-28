import type {
  AdminClientInvite,
  CreatedClientInvite,
} from "../../../../../shared/src/domain/features/admin/clients/invite-types.js";
export type {
  AdminClientInvite,
  CreatedClientInvite,
} from "../../../../../shared/src/domain/features/admin/clients/invite-types.js";
import { AppError } from "../../../lib/app-error.js";

import { and, desc, eq, gt, isNull, lte } from "drizzle-orm";

import { getDatabase } from "../../../lib/service-context.js";
import { clientInvitations, clients } from "../../../../../src/db/schema.js";
import { createInviteToken, hashInviteToken } from "../../invitations/token.js";
import { routes } from "../../../../../shared/src/domain/config/routes.js";
import { getAppBaseUrl } from "../../../lib/app-url.js";
import { requireAdminWorkspace } from "../../auth/identity.js";
import type { Profile } from "../../../../../shared/src/domain/types/database.js";

type CreateClientInviteInput = {
  email: string;
  name: string;
  company?: string;
  expiresInDays: number;
};

function toIsoString(value: Date | string) {
  if (value instanceof Date) {
    return value.toISOString();
  }

  return new Date(value).toISOString();
}

function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

export async function getAdminClientInvites(): Promise<AdminClientInvite[]> {
  const { workspaceId } = await requireAdminWorkspace();
  await expirePendingClientInvites(workspaceId);

  const rows = await getDatabase()
    .select({
      id: clientInvitations.id,
      email: clientInvitations.email,
      status: clientInvitations.status,
      expiresAt: clientInvitations.expiresAt,
      acceptedAt: clientInvitations.acceptedAt,
      createdAt: clientInvitations.createdAt,
      clientName: clients.contactName,
      companyName: clients.companyName,
    })
    .from(clientInvitations)
    .leftJoin(
      clients,
      and(
        eq(clientInvitations.clientId, clients.id),
        eq(clients.workspaceId, workspaceId),
        isNull(clients.deletedAt),
      ),
    )
    .where(eq(clientInvitations.workspaceId, workspaceId))
    .orderBy(desc(clientInvitations.createdAt))
    .limit(25);

  return rows.map((row) => ({
    id: row.id,
    email: row.email,
    clientName: row.clientName ?? "Invited client",
    companyName: row.companyName ?? "Independent client",
    status: row.status,
    expiresAt: toIsoString(row.expiresAt),
    acceptedAt: row.acceptedAt ? toIsoString(row.acceptedAt) : null,
    createdAt: toIsoString(row.createdAt),
  }));
}

export async function createClientInvite(
  input: CreateClientInviteInput,
  inviter: Profile,
): Promise<CreatedClientInvite> {
  const email = normalizeEmail(input.email);
  const workspaceId = inviter.workspace_id;
  const now = new Date();
  const expiresAt = new Date(
    now.getTime() + input.expiresInDays * 24 * 60 * 60 * 1000,
  );

  await expirePendingClientInvites(workspaceId);

  const [pendingInvite] = await getDatabase()
    .select({ id: clientInvitations.id })
    .from(clientInvitations)
    .where(
      and(
        eq(clientInvitations.email, email),
        eq(clientInvitations.workspaceId, workspaceId),
        eq(clientInvitations.status, "pending"),
        gt(clientInvitations.expiresAt, now),
      ),
    )
    .limit(1);

  if (pendingInvite) {
    throw new AppError(
      409,
      "INVITE_PENDING",
      "A pending invite already exists for this email. Wait for it to expire before creating another.",
    );
  }

  const [existingClient] = await getDatabase()
    .select({
      id: clients.id,
      profileId: clients.profileId,
      status: clients.status,
      deletedAt: clients.deletedAt,
    })
    .from(clients)
    .where(and(eq(clients.email, email), eq(clients.workspaceId, workspaceId)))
    .limit(1);

  if (existingClient?.deletedAt) {
    throw new AppError(
      409,
      "CLIENT_DELETED",
      "This email belongs to a deleted client record. Restore or update that record before sending a new invite.",
    );
  }

  if (existingClient?.profileId) {
    throw new AppError(
      409,
      "CLIENT_ALREADY_LINKED",
      "This client already has portal access. Update the client instead of sending a new invite.",
    );
  }

  const clientId = await getDatabase().transaction(async (tx) => {
    const preparedClientId =
      existingClient?.id ??
      (
        await tx
          .insert(clients)
          .values({
            workspaceId,
            email,
            contactName: input.name,
            companyName: input.company?.trim() || "Independent client",
            status: "inactive",
            archivedAt: null,
            deletedAt: null,
            createdBy: inviter.id,
          })
          .returning({ id: clients.id })
      )[0]?.id;

    if (!preparedClientId) {
      throw new Error("Client record could not be prepared.");
    }

    if (existingClient) {
      await tx
        .update(clients)
        .set({
          contactName: input.name,
          companyName: input.company?.trim() || "Independent client",
          status: "inactive",
          archivedAt: null,
          updatedAt: now,
        })
        .where(
          and(
            eq(clients.id, preparedClientId),
            eq(clients.workspaceId, workspaceId),
          ),
        );
    }

    await tx
      .update(clientInvitations)
      .set({
        status: "expired",
        updatedAt: now,
      })
      .where(
        and(
          eq(clientInvitations.email, email),
          eq(clientInvitations.workspaceId, workspaceId),
          eq(clientInvitations.status, "pending"),
        ),
      );

    const token = createInviteToken();
    const tokenHash = hashInviteToken(token);

    await tx.insert(clientInvitations).values({
      workspaceId,
      email,
      clientId: preparedClientId,
      tokenHash,
      status: "pending",
      invitedBy: inviter.id,
      expiresAt,
    });

    return {
      id: preparedClientId,
      token,
    };
  });

  const inviteLink = `${await getAppBaseUrl()}${routes.invite.accept(clientId.token)}`;

  return {
    inviteLink,
    emailSent: false,
    emailDeliveryError:
      "Automatic invite email is not configured. Copy this secure link and send it to the client.",
  };
}

async function expirePendingClientInvites(workspaceId: string) {
  await getDatabase()
    .update(clientInvitations)
    .set({
      status: "expired",
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(clientInvitations.status, "pending"),
        eq(clientInvitations.workspaceId, workspaceId),
        lte(clientInvitations.expiresAt, new Date()),
      ),
    );
}
