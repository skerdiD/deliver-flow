import { test, expect } from "./support/fixtures";
import { appUrl } from "./support/environment";
import { createProject, inviteClient, signIn } from "./support/ui";

test("owner creates a project, assigns a client, and creates a client invitation", async ({
  page,
  data,
}) => {
  await signIn(page, data.owner);
  const name = `Owner delivery ${data.runId}`;
  const description = `Owner-created project ${data.runId}`;
  const projectId = await createProject(page, {
    name,
    description,
    clientName: data.client.name,
    company: data.client.company,
  });
  await expect(page.getByText(description, { exact: true })).toBeVisible();
  await expect(
    page.getByText(data.client.company, { exact: true }).first(),
  ).toBeVisible();
  const [assignment] = await data.sql`
    select p.name, p.description, p.workspace_id, a.client_id, a.assigned_by
    from public.projects p join public.project_assignments a on a.project_id = p.id
    where p.id = ${projectId}
  `;
  expect(
    assignment,
    "Project creation must persist the owner workspace and selected client assignment",
  ).toMatchObject({
    name,
    description,
    workspace_id: data.owner.workspaceId,
    client_id: data.client.clientId,
    assigned_by: data.owner.id,
  });
  await page.reload();
  await expect(page.getByRole("heading", { name, exact: true })).toBeVisible();

  await inviteClient(page, data.invitedEmail, data.invitedName);
  await page.reload();
  const invitation = page
    .getByRole("row")
    .filter({ hasText: data.invitedEmail });
  await expect(invitation).toContainText("Invited");
  await expect(invitation).toContainText(data.invitedName);
  const [persisted] =
    await data.sql`select status, workspace_id from public.client_invitations where email = ${data.invitedEmail}`;
  expect(persisted).toMatchObject({
    status: "pending",
    workspace_id: data.owner.workspaceId,
  });
});

test("new invited client creates an account and can sign in to the assigned project", async ({
  page,
  browser,
  data,
}) => {
  await signIn(page, data.owner);
  const invitePath = await inviteClient(
    page,
    data.invitedEmail,
    data.invitedName,
  );
  const [client] =
    await data.sql`select id from public.clients where workspace_id = ${data.owner.workspaceId} and email = ${data.invitedEmail}`;
  const projectId = await createProject(page, {
    name: `Invited project ${data.runId}`,
    description: "A project prepared before invitation acceptance.",
    clientName: data.invitedName,
    company: "E2E invited company",
  });
  expect(client.id).toBeTruthy();

  const context = await browser.newContext({ baseURL: appUrl });
  try {
    const invited = await context.newPage();
    await invited.goto(invitePath);
    await expect(
      invited.getByText(data.invitedEmail, { exact: true }),
    ).toBeVisible();
    await invited
      .getByLabel("Password", { exact: true })
      .fill(data.invitedPassword);
    await invited
      .getByLabel("Confirm password", { exact: true })
      .fill(data.invitedPassword);
    await invited
      .getByRole("button", { name: "Create account", exact: true })
      .click();
    await expect(
      invited,
      "Invitation acceptance should create the client account and open the portal",
    ).toHaveURL(/\/client\/overview(\?|$)/);
    const [accepted] = await data.sql`
      select i.status, i.accepted_by, c.profile_id, c.status as client_status, p.role, p.workspace_id
      from public.client_invitations i join public.clients c on c.id = i.client_id
      join public.profiles p on p.id = c.profile_id where i.email = ${data.invitedEmail}
    `;
    expect(accepted).toMatchObject({
      status: "accepted",
      client_status: "active",
      role: "client",
      workspace_id: data.owner.workspaceId,
    });
    expect(accepted.accepted_by).toBe(accepted.profile_id);
    // Fresh browser context verifies password authentication independently of auto-login.
    const loginContext = await browser.newContext({ baseURL: appUrl });
    try {
      const clientPage = await loginContext.newPage();
      await signIn(clientPage, {
        ...data.client,
        email: data.invitedEmail,
        password: data.invitedPassword,
      });
      await clientPage
        .getByRole("link", { name: "Open project", exact: true })
        .click();
      await expect(clientPage).toHaveURL(
        `${appUrl}/client/project?projectId=${projectId}`,
      );
      await expect(
        clientPage.getByRole("heading", {
          name: `Invited project ${data.runId}`,
          exact: true,
        }),
      ).toBeVisible();
    } finally {
      await loginContext.close();
    }
  } finally {
    await context.close();
  }
});

test("existing invited client accepts the invitation and accesses the assigned project", async ({
  page,
  browser,
  data,
}) => {
  await signIn(page, data.owner);
  const invitePath = await inviteClient(
    page,
    data.invitedEmail,
    data.invitedName,
  );
  const [client] =
    await data.sql`select id from public.clients where email = ${data.invitedEmail} and workspace_id = ${data.owner.workspaceId}`;
  const project = await data.project(
    { clientId: client.id, workspaceId: data.owner.workspaceId },
    "Existing client invitation",
  );
  // A pre-existing Supabase account without portal access is a supported invite branch.
  const existing = await data.createAccount(
    "existing-invite",
    "client",
    undefined,
    data.invitedEmail,
  );
  const context = await browser.newContext({ baseURL: appUrl });
  try {
    const invited = await context.newPage();
    await signIn(
      invited,
      { ...existing, email: data.invitedEmail },
      invitePath,
    );
    await invited
      .getByRole("button", { name: "Accept invite", exact: true })
      .click();
    await expect(invited).toHaveURL(/\/client\/overview(\?|$)/);
    await invited.goto(`/client/project/${project.id}`);
    await expect(invited).toHaveURL(
      `${appUrl}/client/project?projectId=${project.id}`,
    );
    await expect(
      invited.getByRole("heading", { name: project.name, exact: true }),
    ).toBeVisible();
    const [accepted] =
      await data.sql`select status, accepted_by from public.client_invitations where email = ${data.invitedEmail}`;
    expect(accepted).toMatchObject({
      status: "accepted",
      accepted_by: existing.id,
    });
  } finally {
    await context.close();
  }
});

test("assigned client approves a deliverable milestone and the decision persists", async ({
  page,
  browser,
  data,
}) => {
  const project = await data.project(data.client, "Delivery approval");
  const review = await data.review(project);
  const responseNote = "The final delivery is approved.";
  await signIn(page, data.client);
  await page.goto(`/client/approvals?projectId=${project.id}`);
  await expect(page.getByText(review.title, { exact: true })).toBeVisible();
  await page.getByLabel("Response note", { exact: true }).fill(responseNote);
  await page.getByRole("button", { name: "Approve", exact: true }).click();
  await expect(page.getByText("Approved", { exact: true })).toBeVisible();
  await expect(page.getByText(responseNote, { exact: true })).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Approve", exact: true }),
  ).toHaveCount(0);
  await page.reload();
  await expect(page.getByText("Approved", { exact: true })).toBeVisible();
  const [persisted] = await data.sql`
    select a.status, a.responded_by, a.response_note, a.responded_at, m.status as milestone_status
    from public.approvals a join public.milestones m on m.id = a.milestone_id where a.id = ${review.approvalId}
  `;
  expect(persisted).toMatchObject({
    status: "approved",
    responded_by: data.client.id,
    response_note: responseNote,
    milestone_status: "approved",
  });
  expect(persisted.responded_at).not.toBeNull();
  const ownerContext = await browser.newContext({ baseURL: appUrl });
  try {
    const ownerPage = await ownerContext.newPage();
    await signIn(ownerPage, data.owner);
    await ownerPage.goto(`/admin/projects/${project.id}`);
    await expect(
      ownerPage.getByText(review.title, { exact: true }),
    ).toBeVisible();
    await expect(
      ownerPage.getByText(responseNote, { exact: true }),
    ).toBeVisible();
  } finally {
    await ownerContext.close();
  }
});

test("approval controls wait for hydration before accepting a client response", async ({
  page,
  data,
}) => {
  const project = await data.project(data.client, "Hydration approval");
  const review = await data.review(project);
  await signIn(page, data.client);

  let releaseScripts!: () => void;
  const scriptsReady = new Promise<void>((resolve) => {
    releaseScripts = resolve;
  });
  let heldScripts = 0;
  // Simulate slow script delivery while retaining the real server-rendered UI,
  // application scripts, authentication, and approval mutation.
  await page.route(/\/_next\/static\/.*\.js(?:\?.*)?$/, async (route) => {
    heldScripts += 1;
    await scriptsReady;
    await route.continue();
  });
  const approve = page.getByRole("button", { name: "Approve", exact: true });
  const note = page.getByLabel("Response note", { exact: true });
  try {
    await page.goto(`/client/approvals?projectId=${project.id}`, {
      waitUntil: "commit",
    });
    await expect(page.getByText(review.title, { exact: true })).toBeVisible();
    await expect.poll(() => heldScripts).toBeGreaterThan(0);
    await expect(
      approve,
      "Approval must not accept clicks before its handlers are attached",
    ).toBeDisabled();
    await expect(
      note,
      "A response entered before hydration must not be lost",
    ).toBeDisabled();
  } finally {
    releaseScripts();
    await page.unrouteAll({ behavior: "wait" });
  }
  await expect(approve).toBeEnabled();
  await note.fill("Approved after the review controls are ready.");
  await approve.click();
  await expect(page.getByText("Approved", { exact: true })).toBeVisible();
  const [persisted] =
    await data.sql`select status, responded_by from public.approvals where id = ${review.approvalId}`;
  expect(persisted).toMatchObject({
    status: "approved",
    responded_by: data.client.id,
  });
});

test("client cannot expose a peer client's project or another workspace's project", async ({
  page,
  data,
}) => {
  const own = await data.project(data.client, "Assigned project");
  const peer = await data.project(data.peer, "Peer confidential project");
  const foreign = await data.project(
    data.foreignClient,
    "Foreign confidential project",
  );
  await data.review(peer);
  await data.review(foreign);
  await signIn(page, data.client);
  await expect(
    page.getByRole("link", { name: "Open project", exact: true }),
  ).toHaveCount(1);
  for (const protectedProject of [peer, foreign]) {
    await test.step(`Deny project ${protectedProject.name}`, async () => {
      for (const route of [
        `/client/project/${protectedProject.id}`,
        `/client/project?projectId=${protectedProject.id}`,
        `/client/approvals?projectId=${protectedProject.id}`,
      ]) {
        // Read an authenticated HTTP response independently of browser navigation:
        // streaming Next redirects can discard the original browser response body.
        const response = await page.request.get(route);
        expect(response.status()).toBeLessThan(400);
        const body = await response.text();
        expect(
          body,
          "Protected project names must not appear in the response payload",
        ).not.toContain(protectedProject.name);
        expect(
          body,
          "Protected descriptions must not appear in the response payload",
        ).not.toContain(protectedProject.description);
        expect(
          body,
          "Protected milestone reviews must not be serialized",
        ).not.toContain(`Delivery review ${data.runId}`);
        await page.goto(route);
        const section = route.startsWith("/client/approvals")
          ? "approvals"
          : "project";
        await expect(
          page,
          "Unauthorized selection must fall back to the client's assigned project",
        ).toHaveURL(`${appUrl}/client/${section}?projectId=${own.id}`);
        await expect(
          page.getByRole("heading", {
            name:
              section === "approvals"
                ? `${own.name} milestone reviews`
                : own.name,
            exact: true,
          }),
        ).toBeVisible();
        await expect(
          page.getByText(protectedProject.name, { exact: true }),
        ).toHaveCount(0);
        await expect(
          page.getByText(protectedProject.description, { exact: true }),
        ).toHaveCount(0);
      }
      await page.goto(`/admin/projects/${protectedProject.id}`);
      await expect(page).toHaveURL(/\/client\/overview(\?|$)/);
      await expect(
        page.getByText(protectedProject.name, { exact: true }),
      ).toHaveCount(0);
    });
  }
  const states =
    await data.sql`select status from public.approvals where project_id in ${data.sql([peer.id, foreign.id])}`;
  expect(states.map((row) => row.status)).toEqual(["pending", "pending"]);
});
