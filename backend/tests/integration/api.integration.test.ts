import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import postgres from "postgres";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { getE2EConfig, databaseMarker } from "../../../e2e/support/environment";
import { createApp } from "../../src/app.js";
import { parseEnvironment } from "../../src/config/env.js";
import { createDatabase } from "../../src/db/index.js";

// Exact loopback endpoints, disposable marker, real Auth/DB/Storage. No identity
// or database mocks participate in this suite.
const config = getE2EConfig();
const sql = postgres(config.databaseUrl, { max: 1, prepare: false });
const database = createDatabase(config.databaseUrl);
const admin = createClient(config.supabaseUrl, config.serviceRoleKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const origin = "http://127.0.0.1:5173";
const env = parseEnvironment({
  NODE_ENV: "test",
  DATABASE_URL: config.databaseUrl,
  SUPABASE_URL: config.supabaseUrl,
  SUPABASE_ANON_KEY: config.anonKey,
  SUPABASE_SERVICE_ROLE_KEY: config.serviceRoleKey,
  FRONTEND_ORIGINS: origin,
  APP_URL: origin,
  RATE_LIMIT_MAX: 10000,
  PROJECT_FILE_MAX_UPLOAD_BYTES: 1024,
  NOTIFICATIONS_CRON_SECRET: "dedicated-local-cron-secret",
});
const app = createApp(env, () => {}, database.db);
type Agent = ReturnType<typeof request.agent>;
type Account = {
  id: string;
  email: string;
  password: string;
  workspaceId: string;
  agent: Agent;
  clientId?: string;
};
const accounts: Account[] = [];
const extraEmails = new Set<string>();
const workspaceIds = new Set<string>();
const runId = randomUUID();
let owner: Account,
  otherOwner: Account,
  client: Account,
  peer: Account,
  foreignClient: Account;
let projectId: string, peerProjectId: string, foreignProjectId: string;
let prepared = false;
function mutate(
  agent: Agent,
  method: "post" | "patch" | "put" | "delete",
  path: string,
  body: object = {},
) {
  return agent[method](path)
    .set("Origin", origin)
    .set("X-Requested-With", "DeliverFlow")
    .send(body);
}
async function account(
  role: "owner" | "client",
  workspaceId?: string,
  emailOverride?: string,
  passwordOverride?: string,
): Promise<Account> {
  const email = emailOverride ?? `phase2-${randomUUID()}@deliverflow.test`,
    password = passwordOverride ?? `Phase2-${randomUUID()}-Aa1!`;
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: {
      full_name: `Phase2 ${runId}`,
      ...(role === "client" ? { invited_via: "deliverflow" } : {}),
    },
  });
  if (error || !data.user)
    throw error ?? new Error("Local account creation failed");
  const [profile] =
    await sql`select workspace_id from public.profiles where id=${data.user.id}`;
  workspaceIds.add(profile.workspace_id);
  const result: Account = {
    id: data.user.id,
    email,
    password,
    workspaceId: workspaceId ?? profile.workspace_id,
    agent: request.agent(app),
  };
  accounts.push(result);
  if (workspaceId)
    await sql`update public.profiles set workspace_id=${workspaceId} where id=${result.id}`;
  if (role === "client") {
    const [row] =
      await sql`insert into public.clients (workspace_id,profile_id,email,contact_name,company_name,status) values (${result.workspaceId},${result.id},${email},'API client','API company','active') returning id`;
    result.clientId = row.id;
  }
  const login = await mutate(result.agent, "post", "/api/auth/login", {
    email,
    password,
  });
  expect(login.status, JSON.stringify(login.body)).toBe(200);
  expect(login.body.profile.id).toBe(result.id);
  expect(
    (login.get("Set-Cookie") ?? []).every(
      (cookie: string) =>
        cookie.includes("HttpOnly") && cookie.includes("SameSite=Lax"),
    ),
  ).toBe(true);
  return result;
}
async function project(account: Account) {
  const id = randomUUID();
  await sql`insert into public.projects (id,workspace_id,name,slug,description,status,progress,deadline) values (${id},${account.workspaceId},${`Project ${id}`},${id},'API project','in_progress',40,'2030-12-31')`;
  await sql`insert into public.project_assignments (workspace_id,project_id,client_id) values (${account.workspaceId},${id},${account.clientId!})`;
  return id;
}
async function review() {
  const milestoneId = randomUUID(),
    approvalId = randomUUID();
  await sql`insert into public.milestones (id,workspace_id,project_id,title,status) values (${milestoneId},${owner.workspaceId},${projectId},'Delivery','waiting_approval')`;
  await sql`insert into public.approvals (id,workspace_id,project_id,milestone_id,title,status) values (${approvalId},${owner.workspaceId},${projectId},${milestoneId},'Review delivery','pending')`;
  return { milestoneId, approvalId };
}
beforeAll(async () => {
  const [marker] =
    await sql`select to_regnamespace(${databaseMarker}) is not null as prepared`;
  if (!marker.prepared)
    throw new Error("Refusing fixtures in an unmarked database");
  prepared = true;
  owner = await account("owner");
  otherOwner = await account("owner");
  client = await account("client", owner.workspaceId);
  peer = await account("client", owner.workspaceId);
  foreignClient = await account("client", otherOwner.workspaceId);
  projectId = await project(client);
  peerProjectId = await project(peer);
  foreignProjectId = await project(foreignClient);
});
afterAll(async () => {
  try {
    if (!prepared) return;
    for (const workspaceId of workspaceIds) {
      const rows =
        await sql`select bucket_name,storage_path from public.project_files where workspace_id=${workspaceId}`;
      for (const row of rows) {
        const { error } = await admin.storage
          .from(row.bucket_name)
          .remove([row.storage_path]);
        if (error) throw error;
      }
    }
    const newUsers = extraEmails.size
      ? await sql`select id from auth.users where email in ${sql([...extraEmails])}`
      : [];
    const ids = [...accounts.map((a) => a.id), ...newUsers.map((u) => u.id)];
    if (ids.length) {
      const rows =
        await sql`select workspace_id from public.profiles where id in ${sql(ids)}`;
      for (const row of rows) workspaceIds.add(row.workspace_id);
    }
    for (const id of ids) {
      const { error } = await admin.auth.admin.deleteUser(id);
      if (error) throw error;
    }
    // Trigger-created unlinked client workspaces also belong to this fixture run.
    const generated =
      await sql`select id from public.workspaces where name in (${`Phase2 ${runId} Workspace`},${`Invited ${runId} Workspace`})`;
    for (const row of generated) workspaceIds.add(row.id);
    if (workspaceIds.size)
      await sql`delete from public.workspaces where id in ${sql([...workspaceIds])}`;
  } finally {
    await database.close();
    await sql.end();
  }
});

describe("real REST identity and isolation", () => {
  it("reports anonymous, bad credentials, and restored trusted sessions", async () => {
    expect((await request(app).get("/api/auth/session")).body).toEqual({
      authenticated: false,
    });
    expect(
      (
        await mutate(request.agent(app), "post", "/api/auth/login", {
          email: owner.email,
          password: "incorrect",
        })
      ).status,
    ).toBe(401);
    const result = await owner.agent.get("/api/auth/session");
    expect(result.body).toMatchObject({
      authenticated: true,
      profile: { id: owner.id, workspaceId: owner.workspaceId, role: "owner" },
      redirectTo: "/admin/dashboard",
    });
    expect(JSON.stringify(result.body)).not.toMatch(
      /access_token|refresh_token|service_role/,
    );
  });
  it.each([
    "dashboard",
    "analytics",
    "clients",
    "projects",
    "projects/client-options",
    "projects/quick-actions",
    "milestones",
    "tasks",
    "feedback",
    "payments",
    "files",
    "approvals",
    "notes",
    "settings",
    "settings/workspace",
    "settings/team",
    "invitations",
  ])("protects owner read %s and serves its complete DTO", async (path) => {
    expect((await request(app).get(`/api/admin/${path}`)).status).toBe(401);
    expect((await client.agent.get(`/api/admin/${path}`)).status).toBe(403);
    const result = await owner.agent.get(`/api/admin/${path}`);
    expect(result.status, JSON.stringify(result.body)).toBe(200);
    expect(result.headers["cache-control"]).toContain("no-store");
  });
  it("prevents owner cross-workspace reads and writes including body identity overrides", async () => {
    expect(
      (await otherOwner.agent.get(`/api/admin/projects/${projectId}`)).status,
    ).toBe(404);
    const result = await mutate(
      otherOwner.agent,
      "patch",
      `/api/admin/projects/${projectId}/progress`,
      {
        progress: 99,
        status: "completed",
        workspaceId: owner.workspaceId,
        userId: owner.id,
      },
    );
    expect(result.status).toBe(404);
    const [row] =
      await sql`select progress from public.projects where id=${projectId}`;
    expect(row.progress).toBe(40);
    expect(
      (await owner.agent.get("/api/admin/projects/friendly-legacy-id")).status,
    ).toBe(404);
  });
  it("preserves client selection fallbacks, own-project DTOs and workspace/client isolation", async () => {
    const overview = await client.agent.get("/api/client/overview");
    expect(overview.status).toBe(200);
    expect(overview.body.projects.map((p: { id: string }) => p.id)).toEqual([
      projectId,
    ]);
    const selection = await client.agent.get(
      `/api/client/projects?projectId=${peerProjectId}`,
    );
    expect(selection.body).toMatchObject({
      requestedProjectId: peerProjectId,
      selectedProjectId: projectId,
      didFallback: true,
    });
    for (const id of [peerProjectId, foreignProjectId, randomUUID()]) {
      expect(
        (await client.agent.get(`/api/client/projects/${id}`)).status,
      ).toBe(404);
      expect(
        (
          await mutate(
            client.agent,
            "post",
            `/api/client/projects/${id}/feedback`,
            { message: "Should not be saved" },
          )
        ).status,
      ).toBe(404);
    }
    for (const suffix of ["", "/files", "/payments", "/feedback", "/approvals"])
      expect(
        (await client.agent.get(`/api/client/projects/${projectId}${suffix}`))
          .status,
      ).toBe(200);
    expect((await owner.agent.get("/api/client/overview")).status).toBe(403);
  });
  it("validates every mutation boundary without trusting submitted fields", async () => {
    const invalid = await mutate(owner.agent, "post", "/api/admin/clients", {
      name: "",
      email: "not-email",
      status: "active",
      role: "owner",
    });
    expect(invalid.status).toBe(422);
    expect(invalid.body.error.fields.email).toBeDefined();
    expect(invalid.body.error.requestId).toBe(invalid.headers["x-request-id"]);
    expect(
      (
        await mutate(
          client.agent,
          "post",
          `/api/client/projects/${projectId}/feedback`,
          { message: "no" },
        )
      ).status,
    ).toBe(422);
    expect(
      (await owner.agent.get("/api/notifications?limit=1000000")).status,
    ).toBe(422);
  });
  it.each([
    {
      role: "client",
      path: "feedback",
      body: { message: "no" },
      message: "Please write a short feedback message first.",
    },
    {
      role: "client",
      path: "approval",
      body: { status: "changes_requested", responseNote: "" },
      message: "Please check your change request.",
    },
    {
      role: "client",
      path: "approval",
      body: { status: "approved", responseNote: "x".repeat(801) },
      message: "Please check your approval note.",
    },
    {
      role: "owner",
      path: "notes",
      body: { content: "" },
      message: "Write a note first.",
    },
    {
      role: "owner",
      path: "notification",
      body: {},
      message: "Notification request is invalid.",
    },
  ])(
    "preserves original validation copy for $role $path",
    async ({ role, path, body, message }) => {
      const endpoint =
        path === "feedback"
          ? `/api/client/projects/${projectId}/feedback`
          : path === "approval"
            ? `/api/client/projects/${projectId}/approvals/${randomUUID()}/response`
            : path === "notes"
              ? "/api/admin/notes"
              : "/api/notifications/invalid/read";
      const response = await mutate(
        role === "client" ? client.agent : owner.agent,
        "post",
        endpoint,
        body,
      );
      expect(response.status).toBe(422);
      expect(response.body.error).toMatchObject({
        code: "VALIDATION_FAILED",
        message,
      });
      expect(response.body.error.fields).toBeDefined();
    },
  );
  it("revokes active-client eligibility when its client is archived", async () => {
    await sql`update public.clients set archived_at=now() where id=${client.clientId!}`;
    try {
      const result = await client.agent.get("/api/client/overview");
      expect(result.status).toBe(403);
      expect(result.body.error.code).toBe("CLIENT_MISSING");
    } finally {
      await sql`update public.clients set archived_at=null where id=${client.clientId!}`;
    }
  });
});

describe("delivery workflows through REST", () => {
  it("requests linked approvals, rejects pending conflicts and preserves milestone state", async () => {
    const [milestone] =
      await sql`insert into public.milestones (workspace_id,project_id,title,status) values (${owner.workspaceId},${projectId},'Requested milestone','in_progress') returning id`;
    const body = {
      title: "Please review",
      description: "Review the linked deliverable",
      milestoneId: milestone.id,
    };
    const result = await mutate(
      owner.agent,
      "post",
      `/api/admin/projects/${projectId}/approvals`,
      body,
    );
    expect(result.status).toBe(201);
    expect(
      (
        await mutate(
          owner.agent,
          "post",
          `/api/admin/projects/${projectId}/approvals`,
          body,
        )
      ).status,
    ).toBe(409);
    const [row] =
      await sql`select status from public.milestones where id=${milestone.id}`;
    expect(row.status).toBe("waiting_approval");
  });
  it("creates, updates, archives and deletes clients, with duplicate email conflicts", async () => {
    const values = {
      name: "Managed client",
      email: `managed-${runId}@deliverflow.test`,
      company: "Company",
      status: "paused",
    };
    const created = await mutate(
      owner.agent,
      "post",
      "/api/admin/clients",
      values,
    );
    expect(created.status).toBe(201);
    const id = created.body.clientId;
    expect(
      (await mutate(owner.agent, "post", "/api/admin/clients", values)).status,
    ).toBe(409);
    expect(
      (
        await mutate(owner.agent, "patch", `/api/admin/clients/${id}`, {
          ...values,
          status: "active",
        })
      ).status,
    ).toBe(200);
    expect(
      (await owner.agent.get(`/api/admin/clients/${id}`)).body.status,
    ).toBe("active");
    expect(
      (await mutate(owner.agent, "post", `/api/admin/clients/${id}/archive`))
        .status,
    ).toBe(200);
    expect(
      (await mutate(owner.agent, "delete", `/api/admin/clients/${id}`)).status,
    ).toBe(200);
    expect((await owner.agent.get(`/api/admin/clients/${id}`)).status).toBe(
      404,
    );
  });
  it("creates and updates projects, assignments and cent-based payment summaries", async () => {
    const values = {
      name: `Managed project ${runId}`,
      clientId: client.clientId,
      description: "Full project",
      status: "in_progress",
      progress: 25,
      deadline: "2030-12-31",
      paymentStatus: "partial",
      budgetDollars: 100,
      paidDollars: 25,
    };
    const created = await mutate(
      owner.agent,
      "post",
      "/api/admin/projects",
      values,
    );
    expect(created.status, JSON.stringify(created.body)).toBe(201);
    const id = created.body.projectId;
    const details = await owner.agent.get(`/api/admin/projects/${id}`);
    expect(details.body).toMatchObject({
      budgetCents: 10000,
      paidCents: 2500,
      progress: 25,
    });
    const updated = await mutate(
      owner.agent,
      "patch",
      `/api/admin/projects/${id}`,
      { ...values, clientId: peer.clientId, progress: 60 },
    );
    expect(updated.status).toBe(200);
    expect((await client.agent.get(`/api/client/projects/${id}`)).status).toBe(
      404,
    );
    expect((await peer.agent.get(`/api/client/projects/${id}`)).status).toBe(
      200,
    );
    expect(
      (await mutate(owner.agent, "post", `/api/admin/projects/${id}/archive`))
        .status,
    ).toBe(200);
    expect((await peer.agent.get(`/api/client/projects/${id}`)).status).toBe(
      404,
    );
    expect(
      (await mutate(owner.agent, "delete", `/api/admin/projects/${id}`)).status,
    ).toBe(200);
    const invalid = await mutate(owner.agent, "post", "/api/admin/projects", {
      ...values,
      clientId: foreignClient.clientId,
    });
    expect(invalid.status).toBe(404);
  });
  it("maintains tasks, milestones, updates, activity and client notifications", async () => {
    const item = {
      title: "Task",
      description: "Task details",
      dueDate: "2030-12-31",
    };
    expect(
      (
        await mutate(
          owner.agent,
          "post",
          `/api/admin/projects/${projectId}/tasks`,
          item,
        )
      ).status,
    ).toBe(201);
    const [task] =
      await sql`select id from public.tasks where project_id=${projectId} and title='Task'`;
    expect(
      (
        await mutate(owner.agent, "patch", `/api/admin/tasks/${task.id}`, {
          ...item,
          title: "Edited task",
        })
      ).status,
    ).toBe(200);
    expect(
      (
        await mutate(
          owner.agent,
          "post",
          `/api/admin/projects/${peerProjectId}/tasks/${task.id}/complete`,
        )
      ).status,
    ).toBe(404);
    expect(
      (
        await mutate(
          owner.agent,
          "post",
          `/api/admin/projects/${projectId}/tasks/${task.id}/complete`,
        )
      ).status,
    ).toBe(200);
    expect(
      (await mutate(owner.agent, "delete", `/api/admin/tasks/${task.id}`))
        .status,
    ).toBe(200);
    expect(
      (
        await mutate(
          owner.agent,
          "post",
          `/api/admin/projects/${projectId}/milestones`,
          { ...item, title: "Milestone" },
        )
      ).status,
    ).toBe(201);
    const [milestone] =
      await sql`select id from public.milestones where project_id=${projectId} and title='Milestone'`;
    expect(
      (
        await mutate(
          owner.agent,
          "post",
          `/api/admin/projects/${projectId}/milestones/${milestone.id}/complete`,
        )
      ).status,
    ).toBe(200);
    expect(
      (
        await mutate(
          owner.agent,
          "post",
          `/api/admin/projects/${projectId}/updates`,
          { title: "Progress update", body: "Full update body" },
        )
      ).status,
    ).toBe(201);
    const [notice] =
      await sql`select id from public.notifications where recipient_profile_id=${client.id} and type='project_update_created' order by created_at desc limit 1`;
    expect(notice).toBeDefined();
    const [activity] =
      await sql`select id from public.project_activity where project_id=${projectId} and type='milestone_completed'`;
    expect(activity).toBeDefined();
  });
  it("records feedback, owner responses, status, archive and soft deletion", async () => {
    const result = await mutate(
      client.agent,
      "post",
      `/api/client/projects/${projectId}/feedback`,
      { message: "Please adjust the spacing", clientId: peer.clientId },
    );
    expect(result.status).toBe(201);
    const [row] =
      await sql`select id,client_id from public.feedback where project_id=${projectId} order by created_at desc limit 1`;
    expect(row.client_id).toBe(client.clientId);
    expect(
      (
        await mutate(
          owner.agent,
          "post",
          `/api/admin/feedback/${row.id}/response`,
          { adminResponse: "Updated as requested" },
        )
      ).status,
    ).toBe(200);
    expect(
      (
        await mutate(
          owner.agent,
          "patch",
          `/api/admin/feedback/${row.id}/status`,
          { status: "resolved" },
        )
      ).status,
    ).toBe(200);
    expect(
      (await peer.agent.get(`/api/client/projects/${peerProjectId}/feedback`))
        .body.feedback,
    ).toEqual([]);
    expect(
      (
        await mutate(
          owner.agent,
          "post",
          `/api/admin/feedback/${row.id}/archive`,
        )
      ).status,
    ).toBe(200);
    expect(
      (await mutate(owner.agent, "delete", `/api/admin/feedback/${row.id}`))
        .status,
    ).toBe(200);
  });
  it("atomically approves once with milestone, actor, activity and notification effects", async () => {
    const reviewData = await review();
    expect(
      (
        await mutate(
          peer.agent,
          "post",
          `/api/client/projects/${projectId}/approvals/${reviewData.approvalId}/response`,
          { status: "approved" },
        )
      ).status,
    ).toBe(404);
    const results = await Promise.all(
      [1, 2].map(() =>
        mutate(
          client.agent,
          "post",
          `/api/client/projects/${projectId}/approvals/${reviewData.approvalId}/response`,
          { status: "approved" },
        ),
      ),
    );
    expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
    const [row] =
      await sql`select a.status,a.responded_by,m.status as milestone_status from public.approvals a join public.milestones m on m.id=a.milestone_id where a.id=${reviewData.approvalId}`;
    expect(row).toMatchObject({
      status: "approved",
      responded_by: client.id,
      milestone_status: "approved",
    });
    const notices =
      await sql`select id from public.notifications where entity_id=${reviewData.approvalId} and type='approval_accepted' and recipient_profile_id=${owner.id}`;
    expect(notices).toHaveLength(1);
  });
  it("supports requested changes and every owner approval transition", async () => {
    const r = await review();
    const path = `/api/client/projects/${projectId}/approvals/${r.approvalId}/response`;
    expect(
      (
        await mutate(client.agent, "post", path, {
          status: "changes_requested",
          responseNote: "no",
        })
      ).status,
    ).toBe(422);
    expect(
      (
        await mutate(client.agent, "post", path, {
          status: "changes_requested",
          responseNote: "Please revise the layout",
        })
      ).status,
    ).toBe(200);
    expect(
      (
        await mutate(
          owner.agent,
          "patch",
          `/api/admin/approvals/${r.approvalId}/status`,
          { status: "approved" },
        )
      ).status,
    ).toBe(200);
    expect(
      (
        await mutate(
          owner.agent,
          "post",
          `/api/admin/approvals/${r.approvalId}/cancel`,
          { reason: "Superseded" },
        )
      ).status,
    ).toBe(200);
    expect(
      (
        await mutate(
          owner.agent,
          "delete",
          `/api/admin/approvals/${r.approvalId}`,
        )
      ).status,
    ).toBe(200);
  });
  it("rolls back approval and milestone updates when the real notification insert fails", async () => {
    const r = await review();
    // Only this marked, local fixture workspace is affected by the test trigger.
    await sql.unsafe(
      `create or replace function deliverflow_e2e.phase2_fail_notification() returns trigger language plpgsql as $$ begin if new.workspace_id='${owner.workspaceId}'::uuid and new.type='approval_accepted' then raise exception 'fixture notification failure'; end if; return new; end $$`,
    );
    await sql`create trigger phase2_fail_notification before insert on public.notifications for each row execute function deliverflow_e2e.phase2_fail_notification()`;
    try {
      const result = await mutate(
        client.agent,
        "post",
        `/api/client/projects/${projectId}/approvals/${r.approvalId}/response`,
        { status: "approved" },
      );
      expect(result.status).toBe(500);
      expect(JSON.stringify(result.body)).not.toContain(
        "fixture notification failure",
      );
      const [row] =
        await sql`select a.status,m.status as milestone_status from public.approvals a join public.milestones m on m.id=a.milestone_id where a.id=${r.approvalId}`;
      expect(row).toMatchObject({
        status: "pending",
        milestone_status: "waiting_approval",
      });
    } finally {
      await sql`drop trigger phase2_fail_notification on public.notifications`;
      await sql`drop function deliverflow_e2e.phase2_fail_notification()`;
    }
  });
  it("protects personal notes and recipient-scoped notification state", async () => {
    const created = await mutate(owner.agent, "post", "/api/admin/notes", {
      content: "Owner private note",
      createdBy: otherOwner.id,
    });
    expect(created.status).toBe(201);
    const id = created.body.note.id;
    expect(
      (await mutate(otherOwner.agent, "delete", `/api/admin/notes/${id}`))
        .status,
    ).toBe(404);
    expect(
      (await mutate(owner.agent, "delete", `/api/admin/notes/${id}`)).status,
    ).toBe(200);
    const center = await client.agent.get("/api/notifications/center?limit=8");
    expect(center.status).toBe(200);
    expect(center.body.unreadCount).toBeGreaterThan(0);
    const notification = center.body.notifications[0];
    expect(
      (
        await mutate(
          peer.agent,
          "post",
          `/api/notifications/${notification.id}/read`,
        )
      ).body.updatedCount,
    ).toBe(0);
    expect(
      (
        await mutate(
          client.agent,
          "post",
          `/api/notifications/${notification.id}/read`,
        )
      ).body.updatedCount,
    ).toBe(1);
    expect(
      (await mutate(client.agent, "post", "/api/notifications/read-all"))
        .status,
    ).toBe(200);
    expect(
      (await client.agent.get("/api/notifications/count")).body.unreadCount,
    ).toBe(0);
  });
  it("updates workspace settings with trusted membership", async () => {
    expect(
      (
        await mutate(client.agent, "patch", "/api/admin/settings/workspace", {
          name: "Client override",
        })
      ).status,
    ).toBe(403);
    expect(
      (
        await mutate(owner.agent, "patch", "/api/admin/settings/workspace", {
          name: "API workspace",
          workspaceId: otherOwner.workspaceId,
        })
      ).status,
    ).toBe(200);
    expect(
      (await owner.agent.get("/api/admin/settings/workspace")).body.name,
    ).toBe("API workspace");
  });
});

describe("private storage, payments and invitations", () => {
  it("rejects MIME/signature mismatches, multiple files and quota overflow without side effects", async () => {
    const path = `/api/admin/projects/${projectId}/files`;
    const send = () =>
      owner.agent
        .post(path)
        .set("Origin", origin)
        .set("X-Requested-With", "DeliverFlow");
    const invalid = await send().attach("file", Buffer.from("not a png"), {
      filename: "fake.png",
      contentType: "image/png",
    });
    expect(invalid.status).toBe(422);
    const multiple = await send()
      .attach("file", Buffer.from("first"), "one.txt")
      .attach("file", Buffer.from("second"), "two.txt");
    expect(multiple.status).toBe(413);
    await sql`update public.workspaces set storage_quota_bytes=1 where id=${owner.workspaceId}`;
    try {
      const denied = await send().attach(
        "file",
        Buffer.from("More than one byte"),
        { filename: "quota.txt", contentType: "text/plain" },
      );
      expect(denied.status).toBe(409);
      expect(denied.body.error.code).toBe("STORAGE_QUOTA_EXCEEDED");
    } finally {
      await sql`update public.workspaces set storage_quota_bytes=1073741824 where id=${owner.workspaceId}`;
    }
    const [row] =
      await sql`select storage_used_bytes from public.workspaces where id=${owner.workspaceId}`;
    expect(Number(row.storage_used_bytes)).toBe(0);
  });
  it("rolls back quota and the uploaded object when the real metadata insert fails", async () => {
    await sql.unsafe(
      `create or replace function deliverflow_e2e.phase2_fail_file() returns trigger language plpgsql as $$ begin if new.workspace_id='${owner.workspaceId}'::uuid then raise exception 'fixture metadata failure'; end if; return new; end $$`,
    );
    await sql`create trigger phase2_fail_file before insert on public.project_files for each row execute function deliverflow_e2e.phase2_fail_file()`;
    try {
      const result = await owner.agent
        .post(`/api/admin/projects/${projectId}/files`)
        .set("Origin", origin)
        .set("X-Requested-With", "DeliverFlow")
        .attach("file", Buffer.from("Rollback content"), {
          filename: "rollback.txt",
          contentType: "text/plain",
        });
      expect(result.status).toBe(500);
      expect(result.body.error.message).toBe(
        "File metadata could not be saved. Upload was rolled back.",
      );
      const [row] =
        await sql`select storage_used_bytes from public.workspaces where id=${owner.workspaceId}`;
      expect(Number(row.storage_used_bytes)).toBe(0);
      const objects = await admin.storage
        .from("project-files")
        .list(`workspaces/${owner.workspaceId}/projects/${projectId}`);
      expect(objects.error).toBeNull();
      expect(objects.data).toEqual([]);
    } finally {
      await sql`drop trigger phase2_fail_file on public.project_files`;
      await sql`drop function deliverflow_e2e.phase2_fail_file()`;
    }
  });
  it("preserves cookie refresh, concurrent rotation, old-cookie conversion and revocation semantics", async () => {
    const refreshAccount = await account("owner");
    const login = await mutate(request.agent(app), "post", "/api/auth/login", {
      email: refreshAccount.email,
      password: refreshAccount.password,
    });
    const cookie = (login.get("Set-Cookie") ?? [])
      .find((value) => value.startsWith("sb-"))!
      .split(";")[0];
    const separator = cookie.indexOf("="),
      name = cookie.slice(0, separator);
    const value = decodeURIComponent(cookie.slice(separator + 1));
    expect(value.startsWith("base64-")).toBe(true);
    const session: Record<string, unknown> = JSON.parse(
      Buffer.from(value.slice(7), "base64url").toString(),
    );
    session.expires_at = 1;
    const expired = `${name}=base64-${Buffer.from(JSON.stringify(session)).toString("base64url")}`;
    const refreshed = await Promise.all(
      [1, 2].map(() =>
        request(app).get("/api/auth/session").set("Cookie", expired),
      ),
    );
    for (const response of refreshed) {
      expect(response.status).toBe(200);
      expect(response.body.authenticated).toBe(true);
      expect(
        (response.get("Set-Cookie") ?? []).some((value) =>
          value.includes("HttpOnly"),
        ),
      ).toBe(true);
    }
    const latest = (refreshed[0].get("Set-Cookie") ?? [])
      .filter((value) => value.startsWith(name + "="))
      .at(-1)!
      .split(";")[0];
    const loggedOut = await request(app)
      .post("/api/auth/logout")
      .set("Origin", origin)
      .set("X-Requested-With", "DeliverFlow")
      .set("Cookie", latest);
    expect(loggedOut.status).toBe(200);
    expect(
      (loggedOut.get("Set-Cookie") ?? []).some((value) =>
        value.includes("Max-Age=0"),
      ),
    ).toBe(true);
    const raw = decodeURIComponent(latest.slice(latest.indexOf("=") + 1));
    const revoked: Record<string, unknown> = JSON.parse(
      Buffer.from(raw.slice(7), "base64url").toString(),
    );
    revoked.expires_at = 1;
    const stale = `${name}=base64-${Buffer.from(JSON.stringify(revoked)).toString("base64url")}`;
    expect(
      (await request(app).get("/api/auth/session").set("Cookie", stale)).body,
    ).toEqual({ authenticated: false });
  });
  it("validates uploads and authorizes signed downloads, replacement and deletion", async () => {
    const path = `/api/admin/projects/${projectId}/files`;
    const upload = (name: string, body: Buffer) =>
      owner.agent
        .post(path)
        .set("Origin", origin)
        .set("X-Requested-With", "DeliverFlow")
        .field("category", "deliverable")
        .field("isVisibleToClient", "on")
        .attach("file", body, { filename: name, contentType: "text/plain" });
    expect((await upload("malware.exe", Buffer.from("hello"))).status).toBe(
      422,
    );
    expect((await upload("large.txt", Buffer.alloc(1025, 65))).status).toBe(
      413,
    );
    const created = await upload(
      "delivery.txt",
      Buffer.from("Private delivery"),
    );
    expect(created.status, JSON.stringify(created.body)).toBe(201);
    const id = created.body.uploadedFile.id;
    expect(
      (await peer.agent.get(`/api/client/files/${id}/download`)).status,
    ).toBe(404);
    expect(
      (await otherOwner.agent.get(`/api/admin/files/${id}/download`)).status,
    ).toBe(404);
    const signed = await client.agent.get(`/api/client/files/${id}/download`);
    expect(signed.status).toBe(302);
    expect(signed.headers["referrer-policy"]).toBe("no-referrer");
    const url = new URL(signed.headers.location);
    expect(url.origin).toBe(config.supabaseUrl);
    expect(await (await fetch(url)).text()).toBe("Private delivery");
    await sql`update public.project_files set is_visible_to_client=false where id=${id}`;
    expect(
      (await client.agent.get(`/api/client/files/${id}/download`)).status,
    ).toBe(404);
    expect(
      (
        await mutate(owner.agent, "patch", `/api/admin/files/${id}`, {
          fileName: "Renamed.txt",
        })
      ).status,
    ).toBe(200);
    const replaced = await owner.agent
      .put(`/api/admin/files/${id}/content`)
      .set("Origin", origin)
      .set("X-Requested-With", "DeliverFlow")
      .attach("file", Buffer.from("New content"), {
        filename: "new.txt",
        contentType: "text/plain",
      });
    expect(replaced.status, JSON.stringify(replaced.body)).toBe(200);
    const [quota] =
      await sql`select storage_used_bytes from public.workspaces where id=${owner.workspaceId}`;
    expect(Number(quota.storage_used_bytes)).toBe(11);
    expect(
      (await mutate(owner.agent, "delete", `/api/admin/files/${id}`)).status,
    ).toBe(200);
    const [released] =
      await sql`select storage_used_bytes from public.workspaces where id=${owner.workspaceId}`;
    expect(Number(released.storage_used_bytes)).toBe(0);
    expect(
      (await owner.agent.get(`/api/admin/files/${id}/download`)).status,
    ).toBe(404);
  });
  it("maintains payment status, currency-separated metrics and cron deduplication", async () => {
    const added = await mutate(
      owner.agent,
      "post",
      `/api/admin/projects/${projectId}/payments`,
      {
        amountDollars: 12.34,
        status: "unpaid",
        dueDate: new Date().toISOString().slice(0, 10),
        notes: "API payment",
      },
    );
    expect(added.status).toBe(201);
    const [payment] =
      await sql`select id,amount_cents from public.payments where project_id=${projectId} and notes='API payment'`;
    expect(payment.amount_cents).toBe(1234);
    const cron = () =>
      request(app)
        .post("/api/internal/notifications/payments")
        .set("Authorization", `Bearer ${env.NOTIFICATIONS_CRON_SECRET}`);
    expect(
      (await request(app).get("/api/internal/notifications/payments")).status,
    ).toBe(404);
    const first = await cron();
    expect(first.status).toBe(200);
    expect(first.body.dueNotificationsCreated).toBeGreaterThan(0);
    expect((await cron()).body.dueNotificationsCreated).toBe(0);
    expect(
      (
        await mutate(
          owner.agent,
          "patch",
          `/api/admin/projects/${projectId}/payments/${payment.id}/status`,
          { status: "paid" },
        )
      ).status,
    ).toBe(200);
    const dashboard = await owner.agent.get("/api/admin/dashboard");
    expect(dashboard.status).toBe(200);
    expect(dashboard.body.metrics[0].iconKey).toBe("FolderKanban");
    const analytics = await owner.agent.get("/api/admin/analytics?range=bad");
    expect(analytics.body.range).toBe("6m");
    // Original analytics retains historical paid revenue on a soft-deleted
    // project (2500 above), in addition to the current 1234-cent payment.
    expect(analytics.body.metrics.paidRevenue).toEqual([
      { currency: "USD", amountCents: 3734 },
    ]);
    expect(
      (
        await mutate(
          owner.agent,
          "post",
          `/api/admin/payments/${payment.id}/void`,
          { reason: "Duplicate" },
        )
      ).status,
    ).toBe(200);
    expect(
      (await mutate(owner.agent, "delete", `/api/admin/payments/${payment.id}`))
        .status,
    ).toBe(200);
  });
  it("creates hashed invitations, registers a client and establishes its HttpOnly session", async () => {
    const email = `invited-${runId}@deliverflow.test`;
    extraEmails.add(email);
    const body = {
      email,
      name: `Invited ${runId}`,
      company: "Invite company",
      expiresInDays: 3,
    };
    const created = await mutate(
      owner.agent,
      "post",
      "/api/admin/invitations",
      body,
    );
    expect(created.status, JSON.stringify(created.body)).toBe(201);
    expect(created.body.invite.emailSent).toBe(false);
    expect(
      (await mutate(owner.agent, "post", "/api/admin/invitations", body))
        .status,
    ).toBe(409);
    const token = new URL(created.body.invite.inviteLink).pathname
      .split("/")
      .at(-1)!;
    const preview = await request(app).get(`/api/invitations/${token}`);
    expect(preview.body).toMatchObject({ status: "pending", email });
    const invited = request.agent(app),
      password = `Invited-${randomUUID()}-Aa1!`;
    const accepted = await mutate(
      invited,
      "post",
      `/api/invitations/${token}/register`,
      { password, confirmPassword: password },
    );
    expect(accepted.status, JSON.stringify(accepted.body)).toBe(201);
    expect((await invited.get("/api/auth/session")).body).toMatchObject({
      authenticated: true,
      profile: { email, role: "client", workspaceId: owner.workspaceId },
    });
    expect(
      (
        await mutate(invited, "post", `/api/invitations/${token}/register`, {
          password,
          confirmPassword: password,
        })
      ).status,
    ).toBe(409);
    expect((await mutate(invited, "post", "/api/auth/logout")).status).toBe(
      200,
    );
    expect((await invited.get("/api/auth/session")).body).toEqual({
      authenticated: false,
    });
  });
  it("creates an owner workspace and signs out without exposing session tokens", async () => {
    const email = `signup-${runId}@deliverflow.test`;
    extraEmails.add(email);
    const agent = request.agent(app);
    const result = await mutate(agent, "post", "/api/auth/signup", {
      workspaceName: `Phase2 signup ${runId}`,
      fullName: "Workspace owner",
      email,
      password: `Signup-${runId}-Aa1!`,
    });
    expect(result.status, JSON.stringify(result.body)).toBe(201);
    const session = await agent.get("/api/auth/session");
    expect(session.body.profile).toMatchObject({ email, role: "owner" });
    expect((await mutate(agent, "post", "/api/auth/logout")).status).toBe(200);
    expect((await agent.get("/api/auth/session")).body).toEqual({
      authenticated: false,
    });
  });
  it("allows signed-in invitation completion while rejecting mismatched email and owner conversion", async () => {
    const email = `existing-${runId}@deliverflow.test`;
    extraEmails.add(email);
    const { data, error } = await admin.auth.admin.createUser({
      email,
      password: `Existing-${runId}-Aa1!`,
      email_confirm: true,
      user_metadata: {
        full_name: `Phase2 ${runId}`,
        invited_via: "deliverflow",
      },
    });
    if (error || !data.user)
      throw error ?? new Error("Account creation failed");
    const [initial] =
      await sql`select workspace_id from public.profiles where id=${data.user.id}`;
    workspaceIds.add(initial.workspace_id);
    const invite = await mutate(owner.agent, "post", "/api/admin/invitations", {
      email,
      name: "Existing client",
      expiresInDays: 3,
    });
    expect(invite.status).toBe(201);
    const token = new URL(invite.body.invite.inviteLink).pathname
      .split("/")
      .at(-1)!;
    expect(
      (await mutate(owner.agent, "post", `/api/invitations/${token}/accept`))
        .status,
    ).toBe(403);
    const existing = request.agent(app);
    const login = await mutate(existing, "post", "/api/auth/login", {
      email,
      password: `Existing-${runId}-Aa1!`,
    });
    expect(login.status).toBe(403);
    expect(login.body.error.code).toBe("CLIENT_MISSING");
    expect(
      (await mutate(existing, "post", `/api/invitations/${token}/accept`))
        .status,
    ).toBe(200);
    expect(
      (await existing.get("/api/auth/session")).body.profile.workspaceId,
    ).toBe(owner.workspaceId);
    const ownerInvite = await mutate(
      otherOwner.agent,
      "post",
      "/api/admin/invitations",
      { email: owner.email, name: "Wrong role", expiresInDays: 1 },
    );
    expect(ownerInvite.status).toBe(201);
    const ownerToken = new URL(ownerInvite.body.invite.inviteLink).pathname
      .split("/")
      .at(-1)!;
    expect(
      (
        await mutate(
          owner.agent,
          "post",
          `/api/invitations/${ownerToken}/accept`,
        )
      ).status,
    ).toBe(403);
    const [profile] =
      await sql`select role,workspace_id from public.profiles where id=${owner.id}`;
    expect(profile).toMatchObject({
      role: "owner",
      workspace_id: owner.workspaceId,
    });
  });
  it("rejects expired invitation registration without creating an Auth user", async () => {
    const email = `expired-${runId}@deliverflow.test`;
    extraEmails.add(email);
    const invite = await mutate(owner.agent, "post", "/api/admin/invitations", {
      email,
      name: "Expired client",
      expiresInDays: 1,
    });
    expect(invite.status).toBe(201);
    await sql`update public.client_invitations set expires_at=now()-interval '1 second' where email=${email}`;
    const token = new URL(invite.body.invite.inviteLink).pathname
      .split("/")
      .at(-1)!;
    const result = await mutate(
      request.agent(app),
      "post",
      `/api/invitations/${token}/register`,
      { password: "Password123!", confirmPassword: "Password123!" },
    );
    expect(result.status).toBe(422);
    expect(result.body.error.code).toBe("INVITE_EXPIRED");
    expect(
      await sql`select id from auth.users where email=${email}`,
    ).toHaveLength(0);
  });
  it("supports real demo login and preserves destructive-operation restrictions", async () => {
    const demoWorkspaceId = "00000000-0000-4000-8000-000000000001";
    expect(
      await sql`select id from public.workspaces where id=${demoWorkspaceId}`,
    ).toHaveLength(0);
    await sql`insert into public.workspaces (id,name,slug) values (${demoWorkspaceId},'Local demo fixture','deliverflow-demo')`;
    workspaceIds.add(demoWorkspaceId);
    const demoOwner = await account(
      "owner",
      demoWorkspaceId,
      "admin@deliverflow.demo",
      "Demo123456!",
    );
    const demoClient = await account(
      "client",
      demoWorkspaceId,
      "client@deliverflow.demo",
      "Demo123456!",
    );
    const ownerLogin = await mutate(
      request.agent(app),
      "post",
      "/api/auth/demo",
      { role: "owner" },
    );
    expect(ownerLogin.body.profile.id).toBe(demoOwner.id);
    const clientLogin = await mutate(
      request.agent(app),
      "post",
      "/api/auth/demo",
      { role: "client" },
    );
    expect(clientLogin.body.profile.id).toBe(demoClient.id);
    for (const [method, path] of [
      ["post", `/api/admin/clients/${randomUUID()}/archive`],
      ["delete", `/api/admin/clients/${randomUUID()}`],
      ["post", `/api/admin/projects/${randomUUID()}/archive`],
      ["delete", `/api/admin/projects/${randomUUID()}`],
      ["delete", `/api/admin/tasks/${randomUUID()}`],
      ["delete", `/api/admin/files/${randomUUID()}`],
      ["post", `/api/admin/payments/${randomUUID()}/void`],
      ["delete", `/api/admin/payments/${randomUUID()}`],
      ["post", `/api/admin/feedback/${randomUUID()}/archive`],
      ["delete", `/api/admin/feedback/${randomUUID()}`],
      ["post", `/api/admin/approvals/${randomUUID()}/cancel`],
      ["delete", `/api/admin/approvals/${randomUUID()}`],
    ] as const) {
      const result = await mutate(demoOwner.agent, method, path);
      expect(result.status, `${method} ${path}`).toBe(403);
      expect(result.body.error.code).toBe("DEMO_PROTECTED");
    }
  });
});
