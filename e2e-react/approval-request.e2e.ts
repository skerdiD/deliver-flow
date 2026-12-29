import { test, expect } from "../e2e/support/fixtures";
import { appUrl } from "../e2e/support/environment";
import { signIn } from "../e2e/support/ui";

test("owner requests approval through the project form and the assigned client answers it", async ({
  page,
  browser,
  data,
}) => {
  const project = await data.project(data.client, "Approval request journey");
  await signIn(page, data.owner);
  await page.goto(`/admin/projects/${project.id}`);
  await page
    .getByLabel("Approval title", { exact: true })
    .fill("Final handoff review");
  await page
    .getByLabel("Request note", { exact: true })
    .fill("Review the final delivery before handoff.");
  await page
    .getByRole("button", { name: "Request approval", exact: true })
    .click();
  await expect(
    page.getByText("Approval requested.", { exact: true }),
  ).toBeVisible();
  const [approval] =
    await data.sql`select id,status,requested_by from public.approvals where project_id=${project.id}`;
  expect(approval).toMatchObject({
    status: "pending",
    requested_by: data.owner.id,
  });
  const context = await browser.newContext({ baseURL: appUrl });
  try {
    const client = await context.newPage();
    await signIn(client, data.client);
    await client.goto(`/client/approvals?projectId=${project.id}`);
    await expect(
      client.getByText("Final handoff review", { exact: true }),
    ).toBeVisible();
    await client
      .getByLabel("Response note", { exact: true })
      .fill("Ready for handoff.");
    await client.getByRole("button", { name: "Approve", exact: true }).click();
    await expect(
      client.getByRole("button", { name: "Approve", exact: true }),
    ).toHaveCount(0);
    const [saved] =
      await data.sql`select status,responded_by,response_note from public.approvals where id=${approval.id}`;
    expect(saved).toMatchObject({
      status: "approved",
      responded_by: data.client.id,
      response_note: "Ready for handoff.",
    });
    await page.reload();
    await expect(page.getByText("Approved", { exact: true })).toBeVisible();
  } finally {
    await context.close();
  }
});
