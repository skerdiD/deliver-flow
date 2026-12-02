import { expect, type Page } from "@playwright/test";
import { appUrl } from "./environment";
import type { Account } from "./fixtures";

export async function signIn(page: Page, account: Account, next?: string) {
  await page.goto(next ? `/login?next=${encodeURIComponent(next)}` : "/login");
  await page
    .getByRole("textbox", { name: "Email address", exact: true })
    .fill(account.email);
  await page.getByLabel("Password", { exact: true }).fill(account.password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(
    page,
    `The ${account.email} test account should authenticate through the real login form`,
  ).toHaveURL(
    next ? `${appUrl}${next}` : /\/(admin\/dashboard|client\/overview)(\?|$)/,
  );
}

export async function inviteClient(page: Page, email: string, name: string) {
  await page.goto("/admin/clients");
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Client name", { exact: true }).fill(name);
  await page.getByLabel("Company", { exact: true }).fill("E2E invited company");
  await page.getByRole("button", { name: "Invite", exact: true }).click();
  await expect(
    page.getByText(
      "Invite created. Copy the secure link and send it to the client.",
      { exact: true },
    ),
  ).toBeVisible();
  // The existing copy-link field has no accessible name. Readonly is a semantic
  // attribute, independent of styling; no application markup changes are needed.
  const link = page.getByRole("textbox").and(page.locator("[readonly]"));
  await expect(link).toHaveValue(new RegExp(`^${appUrl}/invite/`));
  const url = new URL(await link.inputValue());
  expect(url.origin, "Invitations must stay on the dedicated test app").toBe(
    appUrl,
  );
  return url.pathname;
}

export async function createProject(
  page: Page,
  input: {
    name: string;
    description: string;
    clientName: string;
    company: string;
  },
) {
  await page.goto("/admin/projects/new");
  await page
    .getByRole("textbox", { name: "Project name", exact: true })
    .fill(input.name);
  await page
    .getByRole("combobox", { name: "Assigned client", exact: true })
    .click();
  await page
    .getByRole("option", {
      name: `${input.company} - ${input.clientName}`,
      exact: true,
    })
    .click();
  await page
    .getByRole("textbox", { name: "Project description", exact: true })
    .fill(input.description);
  await page.getByLabel("Deadline", { exact: true }).fill("2030-12-31");
  await page.getByRole("button", { name: "Save Project", exact: true }).click();
  await expect(page).toHaveURL(/\/admin\/projects\/[\da-f-]+$/);
  await expect(
    page.getByRole("heading", { name: input.name, exact: true }),
  ).toBeVisible();
  return new URL(page.url()).pathname.split("/").at(-1)!;
}
