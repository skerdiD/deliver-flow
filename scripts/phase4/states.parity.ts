import { createHash, randomBytes } from "node:crypto";
import { writeFile } from "node:fs/promises";
import { test, expect } from "../../e2e/support/fixtures";
import { signIn } from "../../e2e/support/ui";
import { appUrl } from "../../e2e/support/environment";

test("paired validation, invitation-history and not-found states", async ({
  browser,
  data,
}) => {
  const directory = "docs/migration/evidence/phase4/parity";
  const tokens = {
    expired: randomBytes(32).toString("base64url"),
    accepted: randomBytes(32).toString("base64url"),
  };
  for (const [status, token] of Object.entries(tokens)) {
    await data.sql`insert into public.client_invitations(workspace_id,email,client_id,token_hash,status,invited_by,accepted_by,expires_at,accepted_at,created_at,updated_at) values (${data.owner.workspaceId},${data.client.email},${data.client.clientId},${createHash("sha256").update(token).digest("hex")},${status},${data.owner.id},${status === "accepted" ? data.client.id : null},'2026-12-01',${status === "accepted" ? "2026-11-30" : null},'2026-11-01','2026-12-01')`;
  }
  const captures: Array<Record<string, unknown>> = [];
  const sizes = {
    desktop: { width: 1440, height: 900 },
    tablet: { width: 768, height: 1024 },
    mobile: { width: 390, height: 844 },
  };
  for (const [viewport, size] of Object.entries(sizes)) {
    const contexts = await Promise.all(
      ["http://127.0.0.1:3211", appUrl].map((baseURL) =>
        browser.newContext({
          baseURL,
          viewport: size,
          colorScheme: "light",
          reducedMotion: "reduce",
          timezoneId: "Europe/Berlin",
        }),
      ),
    );
    try {
      const pages = await Promise.all(
        contexts.map((context) => context.newPage()),
      );
      async function capture(label: string) {
        for (const [index, page] of pages.entries()) {
          await page.evaluate(() => document.fonts.ready);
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
          });
        }
      }
      for (const [status, token] of Object.entries(tokens)) {
        for (const page of pages)
          await page.goto(`/invite/${token}`, { waitUntil: "networkidle" });
        await capture(`invite-${status}`);
      }
      for (const page of pages) {
        const response = await page.goto("/missing-parity-page", {
          waitUntil: "networkidle",
        });
        expect(response?.status()).toBe(404);
        await expect(page).toHaveTitle("DeliverFlow");
      }
      await capture("public-not-found");
      for (const page of pages) {
        await page.goto("/signup", { waitUntil: "networkidle" });
        await page
          .getByRole("button", { name: "Create workspace", exact: true })
          .click();
        await expect(
          page.getByLabel("Workspace name", { exact: true }),
        ).toHaveAttribute("aria-invalid", "true");
      }
      await capture("signup-validation");
      for (const page of pages) await signIn(page, data.owner);
      for (const [label, path, button] of [
        ["client-form-validation", "/admin/clients/new", "Save Client"],
        ["project-form-validation", "/admin/projects/new", "Save Project"],
      ]) {
        for (const page of pages) {
          await page.goto(path, { waitUntil: "networkidle" });
          await page.getByRole("button", { name: button, exact: true }).click();
          await expect(
            page.locator('[aria-invalid="true"]').first(),
          ).toBeVisible();
        }
        await capture(label);
      }
    } finally {
      await Promise.all(contexts.map((context) => context.close()));
    }
  }
  await writeFile(
    `${directory}/state-captures.json`,
    JSON.stringify(
      {
        capturedAt: new Date().toISOString(),
        scope:
          "Real database invitation history, invalid forms and HTTP 404 using identical fixture rows",
        captures,
      },
      null,
      2,
    ) + "\n",
  );
});
