import { readFile } from "node:fs/promises";
import { createClient } from "@supabase/supabase-js";
import { test, expect } from "../e2e/support/fixtures";
import { appUrl, getE2EConfig } from "../e2e/support/environment";
import { signIn } from "../e2e/support/ui";

test("owner uploads a private file and owner/client download links reach signed Storage", async ({
  page,
  browser,
  data,
}, testInfo) => {
  const project = await data.project(data.client, "File handoff");
  const config = getE2EConfig();
  const storage = createClient(config.supabaseUrl, config.serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  }).storage;
  try {
    await signIn(page, data.owner);
    await page.goto(`/admin/projects/${project.id}`);
    await page.getByLabel("Deliverable file", { exact: true }).setInputFiles({
      name: "handoff.txt",
      mimeType: "text/plain",
      buffer: Buffer.from("DeliverFlow private handoff.\n"),
    });
    await page
      .getByRole("button", { name: "Upload file", exact: true })
      .click();
    await expect(
      page.getByText("File uploaded.", { exact: true }),
    ).toBeVisible();
    await page.goto("/admin/files");
    await page
      .getByRole("button", { name: "File actions", exact: true })
      .click();
    const ownerDownload = page.waitForEvent("download");
    await page.getByRole("menuitem", { name: "Download", exact: true }).click();
    const downloaded = await ownerDownload;
    expect(downloaded.suggestedFilename()).toBe("handoff.txt");
    const ownerFile = testInfo.outputPath("owner-handoff.txt");
    await downloaded.saveAs(ownerFile);
    expect(await readFile(ownerFile, "utf8")).toBe(
      "DeliverFlow private handoff.\n",
    );
    const context = await browser.newContext({ baseURL: appUrl });
    try {
      const clientPage = await context.newPage();
      await signIn(clientPage, data.client);
      await clientPage.goto(`/client/files?projectId=${project.id}`);
      const clientDownload = clientPage.waitForEvent("download");
      await clientPage
        .getByRole("link", { name: "Download", exact: true })
        .click();
      const file = await clientDownload;
      expect(file.suggestedFilename()).toBe("handoff.txt");
      const clientFile = testInfo.outputPath("client-handoff.txt");
      await file.saveAs(clientFile);
      expect(await readFile(clientFile, "utf8")).toBe(
        "DeliverFlow private handoff.\n",
      );
    } finally {
      await context.close();
    }
  } finally {
    const objects =
      await data.sql`select storage_path from public.project_files where project_id=${project.id}`;
    if (objects.length) {
      const { error } = await storage
        .from("project-files")
        .remove(objects.map((row) => String(row.storage_path)));
      if (error) throw error;
    }
  }
});
