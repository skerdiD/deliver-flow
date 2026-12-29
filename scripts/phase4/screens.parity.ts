import { mkdir, writeFile } from "node:fs/promises";
import { test, expect } from "../../e2e/support/fixtures";
import { signIn, inviteClient } from "../../e2e/support/ui";
import { appUrl } from "../../e2e/support/environment";
import { getE2EConfig } from "../../e2e/support/environment";
import { createClient } from "@supabase/supabase-js";

test("paired original and React screens share fixtures, time, viewports and interaction state", async ({
  browser,
  data,
}) => {
  const directory = "docs/migration/evidence/phase4/parity";
  const config = getE2EConfig();
  const storage = createClient(config.supabaseUrl, config.serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  }).storage;
  await mkdir(directory, { recursive: true });
  const now = new Date();
  const project = await data.project(data.client, "Website delivery");
  const review = await data.review(project);
  await data.sql`update public.profiles set full_name='Morgan Vale' where id=${data.owner.id}`;
  await data.sql`update public.profiles set full_name='Avery Cole' where id=${data.client.id}`;
  await data.sql`update public.workspaces set name='Delivery Studio',created_at='2026-12-01',updated_at='2026-12-01' where id=${data.owner.workspaceId}`;
  await data.sql`update public.clients set contact_name='Avery Cole',company_name='Northstar Design',created_at='2026-12-01',updated_at='2026-12-01' where id=${data.client.clientId}`;
  await data.sql`update public.projects set name='Website delivery',description='Design, build, review and deliver the Northstar website.',created_at='2026-12-01',updated_at='2026-12-01' where id=${project.id}`;
  await data.sql`update public.approvals set title='Final website review',description='Review the website and approve the delivery.',requested_at='2026-12-15',created_at='2026-12-15',updated_at='2026-12-15' where id=${review.approvalId}`;
  await data.sql`update public.milestones set created_at='2026-12-01',updated_at='2026-12-01' where project_id=${project.id}`;
  await data.sql`insert into public.tasks(workspace_id,project_id,title,description,status,priority,due_date,created_at,updated_at) values (${data.owner.workspaceId},${project.id},'Review responsive layouts','Confirm desktop, tablet and mobile layouts.','in_progress','high','2030-12-31','2026-12-01','2026-12-01')`;
  await data.sql`insert into public.project_updates(workspace_id,project_id,title,body,created_by,created_at) values (${data.owner.workspaceId},${project.id},'Website ready for review','The final website is ready for your review.',${data.owner.id},'2026-12-15')`;
  await data.sql`insert into public.payments(workspace_id,project_id,amount_cents,currency,status,due_date,created_at,updated_at) values (${data.owner.workspaceId},${project.id},250000,'USD','paid','2026-12-01','2026-12-01','2026-12-01'),(${data.owner.workspaceId},${project.id},125000,'USD','unpaid','2030-12-31','2026-12-15','2026-12-15')`;
  await data.sql`insert into public.feedback(workspace_id,project_id,client_id,message,status,admin_response,created_at,updated_at) values (${data.owner.workspaceId},${project.id},${data.client.clientId},'Please check the mobile spacing.','reviewed','We are reviewing the final layout.','2026-12-15','2026-12-15')`;
  await data.sql`insert into public.admin_notes(workspace_id,created_by,content,created_at,updated_at) values (${data.owner.workspaceId},${data.owner.id},'Confirm the final handoff after review.','2026-12-15','2026-12-15')`;
  const captures: Array<Record<string, unknown>> = [];
  let invitePath = "";
  const errors: Array<{ app: string; message: string }> = [];
  const consoleErrors: Array<{ app: string; message: string }> = [];
  const failedRequests: Array<{ app: string; path: string; status: number }> =
    [];
  const sizes = {
    desktop: { width: 1440, height: 900 },
    tablet: { width: 768, height: 1024 },
    mobile: { width: 390, height: 844 },
  };
  try {
    for (const [viewport, size] of Object.entries(sizes)) {
      // Reset only this fixture's capture-generated view history between sizes.
      // Both applications then read the same owner analytics/activity data.
      await data.sql`delete from public.project_view_events where project_id=${project.id}`;
      await data.sql`delete from public.project_activity where project_id=${project.id} and type like 'client_viewed_%'`;
      const contexts = await Promise.all(
        ["http://127.0.0.1:3211", appUrl].map((baseURL) =>
          browser.newContext({
            baseURL,
            viewport: size,
            reducedMotion: "reduce",
            colorScheme: "light",
            timezoneId: "Europe/Berlin",
            locale: "en-US",
          }),
        ),
      );
      try {
        const pages = await Promise.all(
          contexts.map((context) => context.newPage()),
        );
        for (const [index, page] of pages.entries()) {
          const app = index === 0 ? "original" : "react";
          await page.clock.setFixedTime(now);
          page.on("pageerror", (error) =>
            errors.push({ app, message: error.message }),
          );
          page.on("console", (message) => {
            if (message.type() === "error")
              consoleErrors.push({ app, message: message.text() });
          });
          page.on("response", (response) => {
            if (
              response.status() >= 400 &&
              new URL(response.url()).pathname.startsWith("/api/")
            )
              failedRequests.push({
                app,
                path: new URL(response.url()).pathname,
                status: response.status(),
              });
          });
        }
        async function capture(label: string) {
          for (const [index, page] of pages.entries()) {
            await page.evaluate(() => document.fonts.ready);
            await expect(
              page.getByRole("heading", { name: "Something went wrong." }),
            ).toHaveCount(0);
            const app = index === 0 ? "original" : "react";
            const file = `${label}-${viewport}-${app}.png`;
            await page.screenshot({
              path: `${directory}/${file}`,
              fullPage: true,
              animations: "disabled",
            });
            captures.push({
              app,
              file,
              label,
              viewport,
              path: new URL(page.url()).pathname + new URL(page.url()).search,
              title: await page.title(),
            });
          }
        }
        for (const [label, path] of [
          ["landing", "/"],
          ["login", "/login"],
          ["signup", "/signup"],
          ["invite-invalid", "/invite/invalid-token"],
        ]) {
          for (const page of pages)
            await page.goto(path, { waitUntil: "networkidle" });
          await capture(label);
        }
        for (const page of pages) await signIn(page, data.owner);
        if (viewport === "desktop") {
          await pages[1].goto(`/admin/projects/${project.id}`, {
            waitUntil: "networkidle",
          });
          await pages[1]
            .getByLabel("Deliverable file", { exact: true })
            .setInputFiles({
              name: "handoff.txt",
              mimeType: "text/plain",
              buffer: Buffer.from("DeliverFlow paired handoff.\n"),
            });
          await pages[1]
            .getByRole("button", { name: "Upload file", exact: true })
            .click();
          await expect(
            pages[1].getByText("File uploaded.", { exact: true }),
          ).toBeVisible();
          await data.sql`update public.project_files set created_at='2026-12-15',updated_at='2026-12-15' where project_id=${project.id}`;
          await data.sql`update public.project_activity set created_at='2026-12-15' where project_id=${project.id}`;
          await data.sql`update public.notifications set created_at='2026-12-15' where workspace_id=${data.owner.workspaceId}`;
          invitePath = await inviteClient(
            pages[1],
            data.invitedEmail,
            data.invitedName,
          );
        }
        const ownerRoutes: Array<[string, string]> = [
          ["owner-dashboard", "/admin/dashboard"],
          ["owner-analytics", "/admin/analytics?range=6m"],
          ["owner-clients", "/admin/clients"],
          ["owner-client-new", "/admin/clients/new"],
          ["owner-client-detail", `/admin/clients/${data.client.clientId}`],
          ["owner-client-edit", `/admin/clients/${data.client.clientId}/edit`],
          ["owner-projects", "/admin/projects"],
          ["owner-project-new", "/admin/projects/new"],
          ["owner-project-detail", `/admin/projects/${project.id}`],
          ["owner-project-edit", `/admin/projects/${project.id}/edit`],
          ...[
            "milestones",
            "feedback",
            "files",
            "payments",
            "approvals",
            "notes",
            "notifications",
            "settings",
            "settings/workspace",
            "settings/team",
          ].map(
            (path) =>
              [`owner-${path.replaceAll("/", "-")}`, `/admin/${path}`] as [
                string,
                string,
              ],
          ),
        ];
        for (const [label, path] of ownerRoutes) {
          for (const page of pages)
            await page.goto(path, { waitUntil: "networkidle" });
          await capture(label);
        }
        for (const [section, trigger, actions] of [
          ["clients", "Client actions", ["Archive client", "Delete client"]],
          [
            "projects",
            "Project actions",
            ["Archive project", "Delete project"],
          ],
          ["files", "File actions", ["Rename", "Replace file", "Delete file"]],
          ["payments", "Payment actions", ["Void payment", "Delete payment"]],
          [
            "feedback",
            "Feedback actions",
            ["Respond", "Archive feedback", "Delete feedback"],
          ],
          [
            "approvals",
            "Approval actions",
            ["Cancel request", "Delete approval"],
          ],
        ] as const) {
          for (const page of pages) {
            await page.goto(`/admin/${section}`, { waitUntil: "networkidle" });
            await page
              .getByRole("button", { name: trigger, exact: true })
              .first()
              .click();
          }
          await capture(`owner-${section}-actions`);
          for (const page of pages) await page.keyboard.press("Escape");
          for (const action of actions) {
            for (const page of pages) {
              await page
                .getByRole("button", { name: trigger, exact: true })
                .first()
                .click();
              await page
                .getByRole("menuitem", { name: action, exact: true })
                .click();
              await expect(page.getByRole("dialog")).toBeVisible();
            }
            await capture(
              `owner-${section}-${action.toLowerCase().replaceAll(" ", "-")}`,
            );
            for (const page of pages) {
              await page.keyboard.press("Escape");
              await expect(page.getByRole("dialog")).toHaveCount(0);
              if (await page.getByRole("menu").isVisible())
                await page.keyboard.press("Escape");
            }
          }
        }
        for (const page of pages) {
          await page.goto("/admin/dashboard", { waitUntil: "networkidle" });
          await page
            .getByRole("button", { name: "Switch to dark mode", exact: true })
            .click();
        }
        await capture("owner-dashboard-dark");
        for (const page of pages)
          await page
            .getByRole("button", { name: "Switch to light mode", exact: true })
            .click();
        for (const [label, menu] of [
          ["owner-upload-dialog", "Upload Deliverable"],
          ["owner-approval-dialog", "Request Approval"],
        ]) {
          for (const page of pages) {
            await page
              .getByRole("button", { name: "Open quick actions", exact: true })
              .click();
            await page
              .getByRole("menuitem", { name: menu, exact: true })
              .click();
            await expect(page.getByRole("dialog")).toBeVisible();
          }
          await capture(label);
          for (const page of pages) await page.keyboard.press("Escape");
        }
        if (viewport !== "desktop") {
          for (const page of pages)
            await page
              .getByRole("button", {
                name: "Open navigation menu",
                exact: true,
              })
              .click();
          await capture("owner-mobile-navigation");
          for (const page of pages) await page.keyboard.press("Escape");
        }
        for (const page of pages) {
          await page
            .getByRole("button", { name: "Log out", exact: true })
            .click();
          await expect(page).toHaveURL(/\/login$/);
          await page.goto(invitePath, { waitUntil: "networkidle" });
        }
        await capture("invite-valid");
        for (const page of pages) await signIn(page, data.client);
        for (const section of [
          "overview",
          "project",
          "files",
          "feedback",
          "payments",
          "approvals",
          "notifications",
          "settings",
        ]) {
          for (const page of pages)
            await page.goto(`/client/${section}?projectId=${project.id}`, {
              waitUntil: "networkidle",
            });
          await capture(`client-${section}`);
        }
        for (const page of pages) {
          await page.goto(`/client/project?projectId=${project.id}`, {
            waitUntil: "networkidle",
          });
          await page
            .getByRole("button", { name: "Open quick actions", exact: true })
            .click();
        }
        await capture("client-quick-actions");
        for (const page of pages) {
          await page.keyboard.press("Escape");
          await page
            .getByRole("button", { name: "Log out", exact: true })
            .click();
          await signIn(page, data.peer);
          await page.goto("/client/overview", { waitUntil: "networkidle" });
          await expect(
            page.getByRole("heading", {
              name: "No active projects yet",
              exact: true,
            }),
          ).toBeVisible();
        }
        await capture("client-empty");
      } finally {
        await Promise.all(contexts.map((context) => context.close()));
      }
    }
    await writeFile(
      `${directory}/captures.json`,
      JSON.stringify(
        {
          capturedAt: new Date().toISOString(),
          baseline: "9da3818d20eb0671e17c7bb7b9ae467d2bcb182b",
          sameFixture: true,
          fixedBrowserTime: now.toISOString(),
          captures,
          errors,
          consoleErrors,
          failedRequests,
        },
        null,
        2,
      ) + "\n",
    );
    expect(errors).toEqual([]);
    expect(consoleErrors).toEqual([]);
    expect(failedRequests).toEqual([]);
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
