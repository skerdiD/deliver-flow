import { expect, test } from "@playwright/test";

import {
  e2eAuth,
  getSeededClientOptionName,
  hasCredentials,
  signIn,
  signOut,
} from "./support/auth";

test.describe("project file security workflow", () => {
  test.describe.configure({ timeout: 120_000 });

  test.skip(
    !hasCredentials(e2eAuth.owner) ||
      !hasCredentials(e2eAuth.client) ||
      !hasCredentials(e2eAuth.unassignedClient),
    "Set the admin, assigned client, and unassigned client E2E credentials to run the file security workflow test.",
  );

  test("owner upload, client visibility, cross-client denial, replacement, and deletion", async ({
    page,
  }) => {
    const assignedClientOptionName = getSeededClientOptionName(
      e2eAuth.client.email,
    );

    test.skip(
      !assignedClientOptionName,
      "Set E2E_CLIENT_EMAIL to one of the seeded client users so the owner can assign the project.",
    );

    const unique = Date.now();
    const projectName = `File Security QA ${unique}`;
    const initialFileLabel = `Delivery packet ${unique}.pdf`;
    const initialFileName = `Delivery-packet-${unique}.pdf`;
    const replacementFileLabel = `Delivery packet revision ${unique}.pdf`;
    const replacementFileName = `Delivery-packet-revision-${unique}.pdf`;
    const initialFileBytes = Buffer.from("%PDF-1.7 file-security-initial");
    const replacementFileBytes = Buffer.from(
      "%PDF-1.7 file-security-replacement",
    );

    await signIn(page, e2eAuth.owner);
    await page.goto("/admin/projects/new");

    await page.getByLabel("Project name").fill(projectName);
    await page.getByRole("combobox", { name: "Assigned client" }).click();
    await page
      .getByRole("option")
      .filter({ hasText: assignedClientOptionName! })
      .first()
      .click();
    await page
      .getByLabel("Project description")
      .fill("Project file security workflow created by Playwright.");
    await page.getByLabel("Deadline").fill("2026-12-31");
    await page.getByLabel("Budget").fill("1400");
    await page.getByLabel("Paid so far").fill("0");
    await page.getByRole("button", { name: "Save Project" }).click();

    await expect(
      page.getByRole("heading", { name: projectName }),
    ).toBeVisible();

    await page.getByLabel("Display name").fill(initialFileLabel);
    await page.getByLabel("Deliverable file").setInputFiles({
      buffer: initialFileBytes,
      mimeType: "application/pdf",
      name: `initial-${unique}.pdf`,
    });
    await page.getByRole("button", { name: "Upload file" }).click();
    await expect(page.getByText(initialFileName, { exact: true })).toBeVisible({
      timeout: 60_000,
    });

    await page.reload({ waitUntil: "domcontentloaded" });
    await expect(page.getByText(initialFileName, { exact: true })).toBeVisible({
      timeout: 15_000,
    });

    await signOut(page);
    await signIn(page, e2eAuth.client);
    await page.goto("/client/files");
    await expect(
      page.getByText(initialFileName, { exact: true }),
    ).toBeVisible();

    const downloadHref =
      (await page
        .locator(`a[href*="/api/client/files/"]`)
        .filter({ hasText: "Download" })
        .first()
        .getAttribute("href")) ?? "";

    expect(downloadHref).toContain("/api/client/files/");

    await signOut(page);
    await signIn(page, e2eAuth.unassignedClient);
    const deniedDownloadResponse = await page.request.get(downloadHref);

    expect(deniedDownloadResponse.status()).toBe(404);
    expect(await deniedDownloadResponse.json()).toEqual({
      error: "File not found.",
    });

    await signOut(page);
    await signIn(page, e2eAuth.owner);
    await page.goto("/admin/files");

    const initialFileRow = page
      .getByRole("row")
      .filter({ hasText: initialFileName });
    await initialFileRow.getByLabel("File actions").click();
    await page.getByRole("menuitem", { name: "Replace file" }).click();
    await page
      .getByRole("dialog")
      .getByLabel("Replacement display name")
      .fill(replacementFileLabel);
    await page
      .getByRole("dialog")
      .getByLabel("Replacement file")
      .setInputFiles({
        buffer: replacementFileBytes,
        mimeType: "application/pdf",
        name: `replacement-${unique}.pdf`,
      });
    await page.getByRole("button", { name: "Replace file" }).click();
    await expect(
      page
        .getByRole("row")
        .filter({ hasText: replacementFileName })
        .getByText(replacementFileName, { exact: true }),
    ).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText(initialFileName, { exact: true })).toHaveCount(
      0,
    );

    await signOut(page);
    await signIn(page, e2eAuth.client);
    await page.goto("/client/files");
    await expect(
      page.getByText(replacementFileName, { exact: true }),
    ).toBeVisible();
    await expect(page.getByText(initialFileName, { exact: true })).toHaveCount(
      0,
    );

    await signOut(page);
    await signIn(page, e2eAuth.owner);
    await page.goto("/admin/files");

    const replacementFileRow = page
      .getByRole("row")
      .filter({ hasText: replacementFileName });
    await replacementFileRow.getByLabel("File actions").click();
    await page.getByRole("menuitem", { name: "Delete file" }).click();
    await page.getByRole("button", { name: "Delete file" }).click();
    await expect(
      page.getByText(replacementFileName, { exact: true }),
    ).toHaveCount(0, { timeout: 15_000 });

    await signOut(page);
    await signIn(page, e2eAuth.client);
    await page.goto("/client/files");
    await expect(
      page.getByText(replacementFileName, { exact: true }),
    ).toHaveCount(0);
  });
});
