import { randomUUID } from "node:crypto";

import { createClient } from "@supabase/supabase-js";
import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { afterAll, describe, expect, it, vi } from "vitest";

import * as schema from "@/db/schema";

const application = vi.hoisted(() => ({
  database: undefined as PostgresJsDatabase<typeof schema> | undefined,
}));

// Supply a real local connection outside a Next request. Auth creation, the
// new-user trigger, invitation transactions, and password authentication are real.
vi.mock("server-only", () => ({}));
vi.mock("@/db", () => ({
  get db() {
    return application.database;
  },
}));
vi.mock("@/lib/supabase/auth", () => ({ getCurrentUser: async () => null }));

import { acceptClientInviteWithPassword } from "@/features/invitations/invite-data";
import {
  createInviteToken,
  hashInviteToken,
} from "@/features/invitations/token";

const databaseUrl = process.env.DIRECT_URL ?? process.env.DATABASE_URL;
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!databaseUrl || !supabaseUrl || !anonKey || !serviceRoleKey) {
  throw new Error(
    "Invitation integration tests require local Supabase credentials.",
  );
}
const databaseEndpoint = new URL(databaseUrl);
const authEndpoint = new URL(supabaseUrl);
const loopback = ["localhost", "127.0.0.1", "[::1]"];
if (
  !loopback.includes(databaseEndpoint.hostname) ||
  !["postgres:", "postgresql:"].includes(databaseEndpoint.protocol) ||
  databaseEndpoint.search ||
  databaseEndpoint.hash ||
  !loopback.includes(authEndpoint.hostname) ||
  authEndpoint.protocol !== "http:" ||
  authEndpoint.search ||
  authEndpoint.hash
) {
  throw new Error(
    "Invitation integration tests only support local database and Auth endpoints.",
  );
}

const sql = postgres(databaseUrl, { max: 1, prepare: false });
application.database = drizzle(sql, { schema });
const authOptions = {
  auth: { persistSession: false, autoRefreshToken: false },
};
const admin = createClient(supabaseUrl, serviceRoleKey, authOptions);
const password = `Invitation-${randomUUID()}-Aa1!`;
const emails = new Set<string>();
const workspaceIds = new Set<string>();
const generatedWorkspaceNames = new Set<string>();

async function arrangeInvite() {
  const workspaceId = randomUUID();
  const clientId = randomUUID();
  const invitationId = randomUUID();
  const email = `invitation-${randomUUID()}@deliverflow.test`;
  const name = `Invitation ${randomUUID()}`;
  const token = createInviteToken();
  workspaceIds.add(workspaceId);
  emails.add(email);
  generatedWorkspaceNames.add(`${name} Workspace`);
  await sql`insert into public.workspaces (id, name, slug) values (${workspaceId}, 'Invitation test', ${workspaceId})`;
  await sql`
    insert into public.clients (id, workspace_id, email, contact_name, company_name, status)
    values (${clientId}, ${workspaceId}, ${email}, ${name}, 'Invitation company', 'inactive')
  `;
  await sql`
    insert into public.client_invitations (id, workspace_id, client_id, email, token_hash, expires_at)
    values (${invitationId}, ${workspaceId}, ${clientId}, ${email}, ${hashInviteToken(token)}, ${new Date(Date.now() + 86_400_000).toISOString()})
  `;
  return { workspaceId, clientId, invitationId, email, name, token };
}

afterAll(async () => {
  try {
    if (emails.size) {
      const users =
        await sql`select id from auth.users where email in ${sql([...emails])}`;
      if (users.length) {
        const profiles =
          await sql`select workspace_id from public.profiles where id in ${sql(users.map((user) => user.id))}`;
        for (const profile of profiles) workspaceIds.add(profile.workspace_id);
      }
      const generated =
        await sql`select id from public.workspaces where name in ${sql([...generatedWorkspaceNames])}`;
      for (const workspace of generated) workspaceIds.add(workspace.id);
      for (const user of users) {
        const { error } = await admin.auth.admin.deleteUser(user.id);
        if (error) throw error;
      }
    }
    if (workspaceIds.size)
      await sql`delete from public.workspaces where id in ${sql([...workspaceIds])}`;
  } finally {
    await sql.end();
  }
});

describe("new-client invitation with the real Supabase profile trigger", () => {
  it("links the trigger-created client profile to the invited workspace and permits password login", async () => {
    const invite = await arrangeInvite();
    const result = await acceptClientInviteWithPassword({
      token: invite.token,
      password,
    });
    expect(result).toMatchObject({ success: true, email: invite.email });
    const [persisted] = await sql`
      select p.id, p.role, p.workspace_id, c.profile_id, c.status as client_status,
        i.status, i.accepted_by, i.accepted_at
      from public.client_invitations i join public.clients c on c.id = i.client_id
      join public.profiles p on p.id = c.profile_id where i.id = ${invite.invitationId}
    `;
    expect(persisted).toMatchObject({
      role: "client",
      workspace_id: invite.workspaceId,
      client_status: "active",
      status: "accepted",
    });
    expect(persisted.id).toBe(persisted.profile_id);
    expect(persisted.accepted_by).toBe(persisted.profile_id);
    expect(persisted.accepted_at).not.toBeNull();
    const client = createClient(supabaseUrl, anonKey, authOptions);
    const { data, error } = await client.auth.signInWithPassword({
      email: invite.email,
      password,
    });
    expect(error).toBeNull();
    expect(data.user?.id).toBe(persisted.id);
    expect(
      await acceptClientInviteWithPassword({ token: invite.token, password }),
    ).toMatchObject({
      success: false,
      message: "This invite has already been used.",
    });
  });

  it("does not overwrite or delete an existing owner account for the invited email", async () => {
    const invite = await arrangeInvite();
    const { data, error } = await admin.auth.admin.createUser({
      email: invite.email,
      password,
      email_confirm: true,
    });
    expect(error).toBeNull();
    const ownerId = data.user!.id;
    const [before] =
      await sql`select role, workspace_id from public.profiles where id = ${ownerId}`;
    expect(before.role).toBe("owner");
    expect(
      await acceptClientInviteWithPassword({ token: invite.token, password }),
    ).toMatchObject({ success: false });
    const [after] =
      await sql`select role, workspace_id from public.profiles where id = ${ownerId}`;
    expect(after).toEqual(before);
    expect((await admin.auth.admin.getUserById(ownerId)).data.user?.id).toBe(
      ownerId,
    );
    const [client] =
      await sql`select profile_id, status from public.clients where id = ${invite.clientId}`;
    expect(client).toMatchObject({ profile_id: null, status: "inactive" });
    const [invitation] =
      await sql`select status from public.client_invitations where id = ${invite.invitationId}`;
    expect(invitation.status).toBe("pending");
  });

  it("rejects expired invitations without creating an Auth account", async () => {
    const invite = await arrangeInvite();
    await sql`update public.client_invitations set expires_at = ${new Date(Date.now() - 60_000).toISOString()} where id = ${invite.invitationId}`;
    expect(
      await acceptClientInviteWithPassword({ token: invite.token, password }),
    ).toMatchObject({
      success: false,
      message: "This invite has expired. Ask your project owner for a new one.",
    });
    expect(
      await sql`select id from auth.users where email = ${invite.email}`,
    ).toHaveLength(0);
    const [invitation] =
      await sql`select status from public.client_invitations where id = ${invite.invitationId}`;
    expect(invitation.status).toBe("expired");
  });

  it("rejects an invitation whose client email no longer matches", async () => {
    const invite = await arrangeInvite();
    await sql`update public.clients set email = ${`changed-${invite.email}`} where id = ${invite.clientId}`;
    expect(
      await acceptClientInviteWithPassword({ token: invite.token, password }),
    ).toMatchObject({
      success: false,
      message: "Invite is no longer connected to a valid client record.",
    });
    expect(
      await sql`select id from auth.users where email = ${invite.email}`,
    ).toHaveLength(0);
  });
});
