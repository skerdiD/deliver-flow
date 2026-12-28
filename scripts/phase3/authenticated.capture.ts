import { mkdir, writeFile } from "node:fs/promises";
import { createClient } from "@supabase/supabase-js";
import type { Page } from "@playwright/test";
import { test, expect } from "../../e2e/support/fixtures";
import { signIn } from "../../e2e/support/ui";
import { appUrl, getE2EConfig } from "../../e2e/support/environment";

test("capture migrated React authenticated screens using isolated local fixtures", async ({
  browser,
  data,
}) => {
  const config = getE2EConfig();
  const admin = createClient(config.supabaseUrl, config.serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const directory = "docs/migration/evidence/phase3/authenticated";
  await mkdir(directory, { recursive: true });
  const owner = await data.createAccount(
    "baseline-owner",
    "owner",
    undefined,
    "owner.baseline@deliverflow.test",
  );
  const client = await data.createAccount(
    "baseline-client",
    "client",
    owner.workspaceId,
    "client.baseline@deliverflow.test",
  );
  await data.sql`update public.profiles set full_name = 'Morgan Vale' where id = ${owner.id}`;
  await data.sql`update public.profiles set full_name = 'Avery Cole' where id = ${client.id}`;
  await data.sql`update public.workspaces set name = 'Baseline Studio' where id = ${owner.workspaceId}`;
  const [clientRow] =
    await data.sql`insert into public.clients (workspace_id, profile_id, company_name, contact_name, email, status) values (${owner.workspaceId}, ${client.id}, 'Northstar Design', 'Avery Cole', ${client.email}, 'active') returning id`;
  const project = await data.project(
    { clientId: clientRow.id, workspaceId: owner.workspaceId },
    "Website delivery",
  );
  await data.sql`update public.projects set name = 'Website delivery', description = 'Design, build, review and deliver the Northstar website.', live_demo_url = 'https://example.test/preview', repository_url = 'https://example.test/repository' where id = ${project.id}`;
  const review = await data.review(project);
  await data.sql`update public.approvals set title = 'Final website review', description = 'Review the website and approve the final delivery milestone.' where id = ${review.approvalId}`;
  await data.sql`insert into public.tasks (workspace_id, project_id, title, description, status, priority, due_date) values (${owner.workspaceId}, ${project.id}, 'Review responsive layouts', 'Confirm desktop, tablet and mobile layouts.', 'in_progress', 'high', '2030-12-31')`;
  await data.sql`insert into public.project_updates (workspace_id, project_id, title, body, created_by) values (${owner.workspaceId}, ${project.id}, 'Website ready for review', 'The final website is ready. Review the deliverable and share your feedback.', ${owner.id})`;
  await data.sql`insert into public.payments (workspace_id, project_id, amount_cents, currency, status, due_date, notes) values (${owner.workspaceId}, ${project.id}, 250000, 'USD', 'paid', '2026-12-01', 'Initial delivery payment'), (${owner.workspaceId}, ${project.id}, 125000, 'USD', 'unpaid', '2030-12-31', 'Final balance')`;
  await data.sql`insert into public.feedback (workspace_id, project_id, client_id, message, status, admin_response) values (${owner.workspaceId}, ${project.id}, ${clientRow.id}, 'The preview looks good. Please check the mobile spacing.', 'reviewed', 'We are reviewing the final mobile layout now.')`;
  await data.sql`insert into public.admin_notes (workspace_id, created_by, content) values (${owner.workspaceId}, ${owner.id}, 'Confirm the final handoff after the client review.')`;
  const evidence: Array<Record<string, unknown>> = [];
  const objects: string[] = [];
  const viewports = {
    desktop: { width: 1440, height: 900 },
    tablet: { width: 768, height: 1024 },
    mobile: { width: 390, height: 844 },
  };
  async function capture(
    page: Page,
    label: string,
    viewport: string,
    state = "light",
  ) {
    await page.evaluate(() => document.fonts.ready);
    await expect(
      page.getByRole("heading", { name: "Something went wrong." }),
    ).toHaveCount(0);
    const file = `${label}-${state}-${viewport}.png`;
    await page.screenshot({
      path: `${directory}/${file}`,
      fullPage: true,
      animations: "disabled",
    });
    evidence.push({
      file,
      path: new URL(page.url()).pathname + new URL(page.url()).search,
      viewport,
      state,
      title: await page.title(),
    });
  }
  try {
    for (const [viewport, size] of Object.entries(viewports)) {
      const context = await browser.newContext({
        viewport: size,
        baseURL: appUrl,
        reducedMotion: "reduce",
        colorScheme: "light",
      });
      await context.route("**/*", (route) => {
        const url = new URL(route.request().url());
        return [appUrl, config.supabaseUrl].includes(url.origin) ||
          ["blob:", "data:"].includes(url.protocol)
          ? route.continue()
          : route.abort();
      });
      const page = await context.newPage();
      await signIn(page, owner);
      await page.goto(`/admin/projects/${project.id}`, {
        waitUntil: "networkidle",
      });
      if (viewport === "desktop") {
        await page
          .getByLabel("Deliverable file", { exact: true })
          .setInputFiles({
            name: "handoff.txt",
            mimeType: "text/plain",
            buffer: Buffer.from("DeliverFlow baseline handoff.\n"),
          });
        await page
          .getByRole("button", { name: "Upload file", exact: true })
          .click();
        await expect(
          page.getByText("File uploaded.", { exact: true }),
        ).toBeVisible();
        const files =
          await data.sql`select storage_path from public.project_files where project_id = ${project.id}`;
        objects.push(...files.map((file) => String(file.storage_path)));
      }
      const ownerRoutes: Array<[string, string]> = [
        ["owner-dashboard", "/admin/dashboard"],
        ["owner-analytics", "/admin/analytics?range=6m"],
        ["owner-clients", "/admin/clients"],
        ["owner-client-new", "/admin/clients/new"],
        ["owner-client-detail", `/admin/clients/${clientRow.id}`],
        ["owner-client-edit", `/admin/clients/${clientRow.id}/edit`],
        ["owner-projects", "/admin/projects"],
        ["owner-project-new", "/admin/projects/new"],
        ["owner-project-detail", `/admin/projects/${project.id}`],
        ["owner-project-edit", `/admin/projects/${project.id}/edit`],
        ["owner-milestones", "/admin/milestones"],
        ["owner-feedback", "/admin/feedback"],
        ["owner-files", "/admin/files"],
        ["owner-payments", "/admin/payments"],
        ["owner-approvals", "/admin/approvals"],
        ["owner-notes", "/admin/notes"],
        ["owner-notifications", "/admin/notifications"],
        ["owner-settings", "/admin/settings"],
        ["owner-workspace-settings", "/admin/settings/workspace"],
        ["owner-team-settings", "/admin/settings/team"],
      ];
      for (const [label, path] of ownerRoutes) {
        const response = await page.goto(path, { waitUntil: "networkidle" });
        expect(response?.status()).toBe(200);
        expect(new URL(page.url()).pathname).toBe(
          new URL(path, appUrl).pathname,
        );
        await capture(page, label, viewport);
      }
      await page.goto("/admin/dashboard", { waitUntil: "networkidle" });
      await page
        .getByRole("button", { name: "Switch to dark mode", exact: true })
        .click();
      await capture(page, "owner-dashboard", viewport, "dark");
      await page
        .getByRole("button", { name: "Switch to light mode", exact: true })
        .click();
      for (const [label, menu] of [
        ["owner-upload-dialog", "Upload Deliverable"],
        ["owner-approval-dialog", "Request Approval"],
      ]) {
        await page
          .getByRole("button", { name: "Open quick actions", exact: true })
          .click();
        await page.getByRole("menuitem", { name: menu, exact: true }).click();
        await expect(page.getByRole("dialog")).toBeVisible();
        await capture(page, label, viewport, "open");
        await page.keyboard.press("Escape");
      }
      if (viewport !== "desktop") {
        await page
          .getByRole("button", { name: "Open navigation menu", exact: true })
          .click();
        await expect(page.getByRole("dialog")).toBeVisible();
        await capture(page, "owner-navigation", viewport, "open");
        await page.keyboard.press("Escape");
      }
      await context.clearCookies();
      await signIn(page, client);
      const clientRoutes: Array<[string, string]> = [
        ["client-overview", "/client/overview"],
        ["client-project", `/client/project?projectId=${project.id}`],
        ["client-files", `/client/files?projectId=${project.id}`],
        ["client-feedback", `/client/feedback?projectId=${project.id}`],
        ["client-payments", `/client/payments?projectId=${project.id}`],
        ["client-approvals", `/client/approvals?projectId=${project.id}`],
        ["client-notifications", "/client/notifications"],
        ["client-settings", "/client/settings"],
      ];
      for (const [label, path] of clientRoutes) {
        const response = await page.goto(path, { waitUntil: "networkidle" });
        expect(response?.status()).toBe(200);
        await capture(page, label, viewport);
      }
      await page.goto(`/client/project?projectId=${project.id}`, {
        waitUntil: "networkidle",
      });
      await page
        .getByRole("button", { name: "Switch to dark mode", exact: true })
        .click();
      await capture(page, "client-project", viewport, "dark");
      if (viewport !== "desktop") {
        await page
          .getByRole("button", { name: "Open navigation menu", exact: true })
          .click();
        await expect(page.getByRole("dialog")).toBeVisible();
        await capture(page, "client-navigation", viewport, "open-dark");
        await page.keyboard.press("Escape");
      }
      await page
        .getByRole("button", { name: "Switch to light mode", exact: true })
        .click();
      await context.clearCookies();
      await signIn(page, data.peer);
      await capture(page, "client-overview-empty", viewport, "light");
      await context.close();
    }
    await writeFile(
      `${directory}/capture.json`,
      JSON.stringify(
        {
          baseline: "9da3818d20eb0671e17c7bb7b9ae467d2bcb182b",
          capturedAt: new Date().toISOString(),
          browser: browser.version(),
          dataset:
            "Dedicated local marked E2E database; fixed display names, account emails, project labels, amounts and dates; randomized resource IDs. Fixture accounts and objects removed after capture. No credentials/session state saved.",
          viewports,
          evidence,
        },
        null,
        2,
      ) + "\n",
    );
  } finally {
    if (objects.length) {
      const { error } = await admin.storage
        .from("project-files")
        .remove(objects);
      if (error) throw new Error("Baseline test object cleanup failed.");
    }
  }
});
