import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { test as base, expect } from "@playwright/test";
import postgres from "postgres";

import { databaseMarker, getE2EConfig } from "./environment";

export type Account = {
  id: string;
  email: string;
  password: string;
  name: string;
  workspaceId: string;
};
export type Client = Account & { clientId: string; company: string };

class TestData {
  readonly runId = randomUUID();
  readonly config = getE2EConfig();
  readonly sql = postgres(this.config.databaseUrl, {
    max: 1,
    prepare: false,
    connect_timeout: 5,
  });
  private readonly admin = createClient(
    this.config.supabaseUrl,
    this.config.serviceRoleKey,
    {
      auth: { persistSession: false, autoRefreshToken: false },
    },
  );
  private readonly userIds = new Set<string>();
  private readonly workspaceIds = new Set<string>();
  private prepared = false;
  readonly invitedEmail = `invite-${this.runId}@deliverflow.test`;
  readonly invitedName = `Invited ${this.runId}`;
  readonly invitedPassword = `Invite-${randomUUID()}-Aa1!`;
  owner!: Account;
  otherOwner!: Account;
  client!: Client;
  peer!: Client;
  foreignClient!: Client;

  async initialize() {
    const [marker] = await this
      .sql`select to_regnamespace(${databaseMarker}) is not null as prepared`;
    if (!marker.prepared)
      throw new Error(
        "Refusing E2E fixtures: disposable database marker is missing. Run npm run e2e:db.",
      );
    this.prepared = true;
    this.owner = await this.createAccount("owner", "owner");
    this.otherOwner = await this.createAccount("other-owner", "owner");
    this.client = await this.createClient("client", this.owner.workspaceId);
    this.peer = await this.createClient("peer", this.owner.workspaceId);
    this.foreignClient = await this.createClient(
      "foreign",
      this.otherOwner.workspaceId,
    );
  }

  async createAccount(
    key: string,
    role: "owner" | "client",
    workspaceId?: string,
    emailOverride?: string,
  ): Promise<Account> {
    const email = emailOverride ?? `${key}-${this.runId}@deliverflow.test`;
    const name = `${key} ${this.runId}`;
    const password = `E2e-${randomUUID()}-Aa1!`;
    const { data, error } = await this.admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: {
        full_name: name,
        ...(role === "client" ? { invited_via: "deliverflow" } : {}),
      },
    });
    if (error || !data.user)
      throw new Error(
        `Could not create dedicated ${key} account: ${error?.message}`,
      );
    this.userIds.add(data.user.id);
    const [profile] = await this
      .sql`select workspace_id from public.profiles where id = ${data.user.id}`;
    if (!profile)
      throw new Error(
        "The real Supabase new-user trigger did not create a profile.",
      );
    this.workspaceIds.add(profile.workspace_id);
    if (workspaceId) {
      await this
        .sql`update public.profiles set workspace_id = ${workspaceId} where id = ${data.user.id}`;
    }
    return {
      id: data.user.id,
      email,
      name,
      password,
      workspaceId: workspaceId ?? profile.workspace_id,
    };
  }

  private async createClient(
    key: string,
    workspaceId: string,
  ): Promise<Client> {
    const account = await this.createAccount(key, "client", workspaceId);
    const company = `${key} company ${this.runId}`;
    const [client] = await this.sql`
      insert into public.clients (workspace_id, profile_id, company_name, contact_name, email, status)
      values (${workspaceId}, ${account.id}, ${company}, ${account.name}, ${account.email}, 'active') returning id
    `;
    return { ...account, company, clientId: client.id };
  }

  async project(
    client: Pick<Client, "clientId" | "workspaceId">,
    label: string,
  ) {
    const id = randomUUID();
    const name = `${label} ${this.runId}`;
    const description = `Private ${label} description ${this.runId}`;
    await this.sql`
      insert into public.projects (id, workspace_id, name, slug, description, status, progress, deadline)
      values (${id}, ${client.workspaceId}, ${name}, ${id}, ${description}, 'in_progress', 50, '2030-12-31')
    `;
    await this.sql`
      insert into public.project_assignments (workspace_id, project_id, client_id)
      values (${client.workspaceId}, ${id}, ${client.clientId})
    `;
    return { id, name, description, workspaceId: client.workspaceId };
  }

  async review(project: { id: string; workspaceId: string }) {
    const milestoneId = randomUUID();
    const approvalId = randomUUID();
    const title = `Delivery review ${this.runId}`;
    await this.sql`
      insert into public.milestones (id, workspace_id, project_id, title, status, is_visible_to_client, due_date)
      values (${milestoneId}, ${project.workspaceId}, ${project.id}, 'Final deliverable', 'waiting_approval', true, '2030-12-31')
    `;
    await this.sql`
      insert into public.approvals (id, workspace_id, project_id, milestone_id, title, description, status)
      values (${approvalId}, ${project.workspaceId}, ${project.id}, ${milestoneId}, ${title}, 'Review the final delivery milestone.', 'pending')
    `;
    return { milestoneId, approvalId, title };
  }

  async dispose() {
    const errors: unknown[] = [];
    try {
      if (!this.prepared) return;
      // Include accounts/workspaces created by the invitation UI, even on partial failure.
      const invitedUsers = await this
        .sql`select id from auth.users where email = ${this.invitedEmail}`;
      for (const user of invitedUsers) this.userIds.add(user.id);
      const workspaces = this.userIds.size
        ? await this.sql`
            select workspace_id as id from public.profiles where id in ${this.sql([...this.userIds])}
            union select id from public.workspaces where name = ${`${this.invitedName} Workspace`}
          `
        : [];
      for (const workspace of workspaces) this.workspaceIds.add(workspace.id);
      for (const id of this.userIds) {
        const { error } = await this.admin.auth.admin.deleteUser(id);
        if (error)
          errors.push(new Error(`E2E auth cleanup failed: ${error.message}`));
      }
      if (this.workspaceIds.size) {
        await this
          .sql`delete from public.workspaces where id in ${this.sql([...this.workspaceIds])}`;
      }
    } catch (error) {
      errors.push(error);
    } finally {
      await this.sql.end();
    }
    if (errors.length)
      throw new AggregateError(
        errors,
        "E2E cleanup failed; dispose of the dedicated stack with npm run e2e:stop.",
      );
  }
}

export const test = base.extend<{ data: TestData }>({
  data: [
    async ({}, runTest) => {
      const data = new TestData();
      try {
        await data.initialize();
        await runTest(data);
      } finally {
        await data.dispose();
      }
    },
    { timeout: 30_000 },
  ],
});

export { expect };
