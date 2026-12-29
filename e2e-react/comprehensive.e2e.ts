import type { Page } from "@playwright/test";
import { test, expect } from "../e2e/support/fixtures";
import { appUrl } from "../e2e/support/environment";
import { signIn } from "../e2e/support/ui";

function card(page: Page, title: string) {
  return page
    .getByRole("heading", { name: title, exact: true })
    .locator("..")
    .locator("..");
}

test("owner edits clients and delivers tasks, milestones, updates, payments and settings", async ({
  page,
  data,
}) => {
  const project = await data.project(data.client, "Complete delivery");
  const pageErrors: string[] = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));
  await signIn(page, data.owner);
  await page.goto(`/admin/clients/${data.client.clientId}/edit`);
  await page.getByLabel("Client name", { exact: true }).fill("Updated contact");
  await page.getByRole("button", { name: "Save Client", exact: true }).click();
  await expect(page).toHaveURL(
    `${appUrl}/admin/clients/${data.client.clientId}`,
  );
  await expect(
    page.getByText("Updated contact", { exact: true }).first(),
  ).toBeVisible();
  const [client] =
    await data.sql`select contact_name from public.clients where id=${data.client.clientId}`;
  expect(client.contact_name).toBe("Updated contact");

  await page.goto(`/admin/projects/${project.id}/edit`);
  await page
    .getByLabel("Project name", { exact: true })
    .fill("Updated delivery");
  await page.getByRole("button", { name: "Save Project", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Updated delivery", exact: true }),
  ).toBeVisible();
  // The original page does not mount its retained task card. Verify that action
  // through the real authenticated API, keeping the original screen unchanged.
  const headers = { Origin: appUrl, "X-Requested-With": "DeliverFlow" };
  const taskResponse = await page.request.post(
    `/api/admin/projects/${project.id}/tasks`,
    {
      headers,
      data: {
        title: "Verify delivery",
        description: "Check the final client handoff.",
        dueDate: "2030-12-31",
      },
    },
  );
  expect(taskResponse.status()).toBe(201);
  const [task] =
    await data.sql`select id from public.tasks where project_id=${project.id} and title='Verify delivery'`;
  const completed = await page.request.post(
    `/api/admin/projects/${project.id}/tasks/${task.id}/complete`,
    { headers, data: {} },
  );
  expect(completed.status()).toBe(200);
  let detailRefreshes = 0;
  page.on("request", (request) => {
    if (
      request.method() === "GET" &&
      new URL(request.url()).pathname === `/api/admin/projects/${project.id}`
    )
      detailRefreshes++;
  });

  const milestones = card(page, "Project roadmap");
  await milestones
    .getByLabel("Milestone title", { exact: true })
    .fill("Deliver final assets");
  await milestones
    .getByLabel("Description", { exact: true })
    .fill("Send final assets and documentation.");
  await milestones.getByLabel("Due date", { exact: true }).fill("2030-12-31");
  await milestones
    .getByRole("button", { name: "Add milestone", exact: true })
    .click();
  await expect(
    milestones.getByText("Deliver final assets", { exact: true }),
  ).toBeVisible();
  await page.waitForLoadState("networkidle");
  expect(
    detailRefreshes,
    "One milestone mutation must issue one detail refresh",
  ).toBe(1);
  await milestones
    .getByRole("button", { name: "Mark complete", exact: true })
    .click();
  await expect(
    milestones.getByRole("button", { name: "Mark complete", exact: true }),
  ).toHaveCount(0);

  const updates = card(page, "Project updates");
  await updates
    .getByLabel("Update title", { exact: true })
    .fill("Final handoff ready");
  await updates
    .getByLabel("Update message", { exact: true })
    .fill("The final delivery is ready for your review.");
  await updates
    .getByRole("button", { name: "Add project update", exact: true })
    .click();
  await expect(
    updates.getByText("Final handoff ready", { exact: true }),
  ).toBeVisible();

  const payments = card(page, "Payments");
  await payments.getByLabel("Amount", { exact: true }).fill("125.29");
  await payments.getByLabel("Due date", { exact: true }).fill("2030-12-31");
  await payments.getByLabel("Notes", { exact: true }).fill("Final invoice");
  await payments
    .getByRole("button", { name: "Add payment", exact: true })
    .click();
  // The original UI rounds display amounts to whole dollars; stored cents stay exact.
  await expect(payments.getByText("$125", { exact: true })).toBeVisible();
  const [persisted] = await data.sql`
    select
      (select status from public.tasks where project_id=${project.id} and title='Verify delivery') as task,
      (select status from public.milestones where project_id=${project.id} and title='Deliver final assets') as milestone,
      (select amount_cents from public.payments where project_id=${project.id} and notes='Final invoice') as cents,
      (select count(*)::int from public.notifications where recipient_profile_id=${data.client.id}) as notifications,
      (select count(*)::int from public.project_activity where project_id=${project.id}) as activity
  `;
  expect(persisted).toMatchObject({
    task: "completed",
    milestone: "completed",
    cents: 12529,
  });
  expect(persisted.notifications).toBeGreaterThan(0);
  expect(persisted.activity).toBeGreaterThan(0);
  await page.goto("/admin/settings/workspace");
  await page
    .getByLabel("Workspace name", { exact: true })
    .fill("Verified delivery studio");
  await page
    .getByRole("button", { name: "Save workspace", exact: true })
    .click();
  await expect(
    page.getByText("Workspace name updated.", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Save workspace", exact: true }),
  ).toBeDisabled();
  await page.reload();
  await expect(page.getByLabel("Workspace name", { exact: true })).toHaveValue(
    "Verified delivery studio",
  );
  expect(pageErrors).toEqual([]);
});

test("client requests revisions and sends feedback that the owner responds to", async ({
  page,
  browser,
  data,
}) => {
  const project = await data.project(data.client, "Client review delivery");
  const review = await data.review(project);
  await signIn(page, data.client);
  await page.goto(`/client/approvals?projectId=${project.id}`);
  await page
    .getByRole("button", { name: "Request changes", exact: true })
    .click();
  await expect(
    page.getByText("Please check your change request.", {
      exact: true,
    }),
  ).toBeVisible();
  await page
    .getByLabel("Response note", { exact: true })
    .fill("Please adjust the header spacing.");
  await page
    .getByRole("button", { name: "Request changes", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Request changes", exact: true }),
  ).toHaveCount(0);
  const [approval] =
    await data.sql`select status,response_note,responded_by from public.approvals where id=${review.approvalId}`;
  expect(approval).toMatchObject({
    status: "changes_requested",
    response_note: "Please adjust the header spacing.",
    responded_by: data.client.id,
  });
  await page.goto(`/client/feedback?projectId=${project.id}`);
  await page
    .getByLabel("Your message", { exact: true })
    .fill("Please check the tablet layout before handoff.");
  await page
    .getByRole("button", { name: "Send feedback", exact: true })
    .click();
  await expect(
    page.getByText("Please check the tablet layout before handoff.", {
      exact: true,
    }),
  ).toBeVisible();
  const ownerContext = await browser.newContext({ baseURL: appUrl });
  try {
    const owner = await ownerContext.newPage();
    await signIn(owner, data.owner);
    await owner.goto("/admin/feedback");
    await owner
      .getByRole("button", { name: "Feedback actions", exact: true })
      .click();
    await owner.getByRole("menuitem", { name: "Respond", exact: true }).click();
    const dialog = owner.getByRole("dialog");
    await dialog
      .getByRole("textbox")
      .fill("The tablet layout has been corrected.");
    await dialog
      .getByRole("button", { name: "Save response", exact: true })
      .click();
    await expect(dialog).toHaveCount(0);
    await page.reload();
    await expect(
      page.getByText("The tablet layout has been corrected.", { exact: true }),
    ).toBeVisible();
    const [feedback] =
      await data.sql`select admin_response,status from public.feedback where project_id=${project.id}`;
    expect(feedback).toMatchObject({
      admin_response: "The tablet layout has been corrected.",
      status: "reviewed",
    });
  } finally {
    await ownerContext.close();
  }
});

test("tablet analytics preserves scroll on range changes and the mobile menu supports keyboard dismissal", async ({
  page,
  data,
}) => {
  await page.setViewportSize({ width: 768, height: 1024 });
  await signIn(page, data.owner);
  await page.goto("/admin/analytics");
  const main = page.locator(".dashboard-theme main");
  await main.evaluate((element) => {
    element.scrollTop = 400;
  });
  const initial = await main.evaluate((element) => element.scrollTop);
  expect(initial).toBeGreaterThan(0);
  // Trigger the range control without Playwright scrolling it back into view.
  await page
    .getByRole("button", { name: "90 days", exact: true })
    .evaluate((button) => (button as HTMLButtonElement).click());
  await expect(page).toHaveURL(/range=90d/);
  expect(await main.evaluate((element) => element.scrollTop)).toBe(initial);
  await page.setViewportSize({ width: 390, height: 844 });
  const trigger = page.getByRole("button", {
    name: "Open navigation menu",
    exact: true,
  });
  await trigger.click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(trigger).toBeFocused();
});

test("client creation, progress updates and all compatibility redirects persist their original behavior", async ({
  page,
  data,
}) => {
  const project = await data.project(data.client, "Route parity delivery");
  await signIn(page, data.owner);
  await page.goto("/admin/clients/new");
  await page
    .getByLabel("Client name", { exact: true })
    .fill("New delivery contact");
  const email = `new-contact-${data.runId}@deliverflow.test`;
  await page.getByLabel("Email address", { exact: true }).fill(email);
  await page.getByLabel("Company", { exact: true }).fill("Delivery company");
  await page.getByRole("button", { name: "Save Client", exact: true }).click();
  await expect(page).toHaveURL(`${appUrl}/admin/clients`);
  const [client] =
    await data.sql`select contact_name,workspace_id from public.clients where email=${email}`;
  expect(client).toMatchObject({
    contact_name: "New delivery contact",
    workspace_id: data.owner.workspaceId,
  });
  await page.goto(`/admin/projects/${project.id}`);
  const status = card(page, "Project status");
  await status.getByLabel("Progress", { exact: true }).fill("73");
  await status
    .getByRole("button", { name: "Save status", exact: true })
    .click();
  await expect(
    status.getByText("Project progress updated.", { exact: true }),
  ).toBeVisible();
  const [saved] =
    await data.sql`select progress from public.projects where id=${project.id}`;
  expect(saved.progress).toBe(73);
  await page.goto("/admin/tasks");
  await expect(page).toHaveURL(`${appUrl}/admin/milestones`);
  await page.getByRole("button", { name: "Log out", exact: true }).click();
  await signIn(page, data.client);
  await page.goto("/client/dashboard");
  await expect(page).toHaveURL(`${appUrl}/client/overview`);
  for (const section of ["project", "files", "feedback", "payments"]) {
    await page.goto(`/client/${section}/${project.id}`);
    await expect(page).toHaveURL(
      `${appUrl}/client/${section}?projectId=${project.id}`,
    );
  }
  await page.goto("/client/project?projectId=missing-project");
  await expect(page).toHaveURL(
    `${appUrl}/client/project?projectId=${project.id}`,
  );
});
