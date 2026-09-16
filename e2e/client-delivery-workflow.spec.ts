import { expect, test } from "@playwright/test";

import {
  e2eAuth,
  getSeededClientOptionName,
  hasCredentials,
  signIn,
  signOut,
} from "./support/auth";

test.describe("client delivery workflow", () => {
  test.describe.configure({ timeout: 90_000 });

  test.skip(
    !hasCredentials(e2eAuth.owner) || !hasCredentials(e2eAuth.client),
    "Set E2E_ADMIN_EMAIL, E2E_ADMIN_PASSWORD, E2E_CLIENT_EMAIL, and E2E_CLIENT_PASSWORD to run the delivery workflow e2e test.",
  );

  test("admin requests approval and client approves it", async ({ page }) => {
    const clientOptionName = getSeededClientOptionName(e2eAuth.client.email);

    test.skip(
      !clientOptionName,
      "Set E2E_CLIENT_EMAIL to one of the seeded client users so the admin can assign the project to that client.",
    );

    const unique = Date.now();
    const projectName = `Workflow QA ${unique}`;
    const approvalTitle = `Final approval ${unique}`;

    await signIn(page, e2eAuth.owner);
    await page.goto("/admin/projects/new");

    await page.getByLabel("Project name").fill(projectName);
    await page.getByRole("combobox", { name: "Assigned client" }).click();
    await page
      .getByRole("option")
      .filter({ hasText: clientOptionName! })
      .first()
      .click();
    await page
      .getByLabel("Project description")
      .fill("QA workflow project created by Playwright.");
    await page.getByLabel("Deadline").fill("2026-12-31");
    await page.getByLabel("Budget").fill("1200");
    await page.getByLabel("Paid so far").fill("0");
    await page.getByRole("button", { name: "Save Project" }).click();

    await expect(
      page.getByRole("heading", { name: projectName }),
    ).toBeVisible();
    await expect(page.getByLabel("Deliverable file")).toBeVisible();

    await page.getByLabel("Approval title").fill(approvalTitle);
    await page
      .getByLabel("Request note")
      .fill("Please review and approve this final deliverable.");
    await page.getByRole("button", { name: "Request approval" }).click();
    await expect(page.getByText("Approval requested.")).toBeVisible();

    await signOut(page);
    await signIn(page, e2eAuth.client);

    await expect(
      page.getByRole("heading", { name: projectName, exact: true }),
    ).toBeVisible();
    const clientNotificationsButton = page.getByRole("button", {
      name: /notifications/i,
    });
    await expect(clientNotificationsButton).toBeVisible();
    await clientNotificationsButton.click();
    const approvalNotification = page
      .locator('[data-slot="notification-row"]')
      .filter({ hasText: approvalTitle });
    await expect(approvalNotification).toHaveCount(1);
    await expect(
      approvalNotification.getByText("New approval request"),
    ).toBeVisible();
    await approvalNotification.getByRole("button", { name: "Open" }).click();
    await expect(page).toHaveURL(/\/client\/approvals\?projectId=/);
    const approvalUrl = page.url();
    await expect(
      page.getByRole("button", { name: /notifications/i }),
    ).toBeVisible();

    await page.goto("/client/notifications");
    const readApprovalNotification = page
      .locator('[data-slot="notification-row"]')
      .filter({ hasText: approvalTitle });
    await expect(readApprovalNotification.getByText("Read")).toBeVisible();

    await page.goto(approvalUrl);
    await page.getByLabel("Response note").fill("Approved for final delivery.");
    await page.getByRole("button", { name: "Approve" }).click();
    await expect(page.getByText("Approved")).toBeVisible();

    await signOut(page);
    await signIn(page, e2eAuth.owner);
    const ownerNotificationsButton = page.getByRole("button", {
      name: /notifications/i,
    });
    await ownerNotificationsButton.click();
    const acceptedNotification = page
      .locator('[data-slot="notification-row"]')
      .filter({ hasText: approvalTitle });
    await expect(acceptedNotification).toHaveCount(1);
    await expect(
      acceptedNotification.getByText("Approval accepted"),
    ).toBeVisible();
    await page.goto("/admin/approvals");

    const approvalRow = page
      .getByRole("row")
      .filter({ hasText: approvalTitle });
    await expect(approvalRow).toHaveCount(1);
    await expect(
      approvalRow.getByText("Approved", { exact: true }),
    ).toBeVisible();
  });
});
