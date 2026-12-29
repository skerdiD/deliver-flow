import { test, expect } from "../e2e/support/fixtures";
import { appUrl } from "../e2e/support/environment";
import { signIn } from "../e2e/support/ui";
import { getE2EConfig } from "../e2e/support/environment";
import { createClient } from "@supabase/supabase-js";

test("analytics retains its original error state and can retry the real endpoint", async ({
  page,
  data,
}) => {
  await signIn(page, data.owner);
  const failing = "**/api/admin/analytics?range=6m";
  await page.route(failing, (route) =>
    route.fulfill({
      status: 500,
      contentType: "application/json",
      body: JSON.stringify({
        error: {
          code: "INTERNAL_ERROR",
          message: "We could not complete that request.",
        },
      }),
    }),
  );
  await page.goto("/admin/analytics");
  await expect(
    page.getByRole("heading", {
      name: "Analytics could not load",
      exact: true,
    }),
  ).toBeVisible();
  await page.unroute(failing);
  await page.getByRole("button", { name: "Try again", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Analytics", exact: true }),
  ).toBeVisible();
  await page.goto("/admin");
  await expect(
    page.getByRole("heading", { name: "404", exact: true }),
  ).toBeVisible();
});

test("owner registration creates a workspace and signs in through the original form", async ({
  page,
  data,
}) => {
  await page.goto("/signup");
  await page
    .getByLabel("Workspace name", { exact: true })
    .fill(`Signup studio ${data.runId}`);
  await page.getByLabel("Full name", { exact: true }).fill(data.invitedName);
  await page
    .getByLabel("Email address", { exact: true })
    .fill(data.invitedEmail);
  await page.getByLabel("Password", { exact: true }).fill(data.invitedPassword);
  await page
    .getByRole("button", { name: "Create workspace", exact: true })
    .click();
  await expect(page).toHaveURL(`${appUrl}/admin/dashboard`);
  await expect(
    page.getByRole("heading", { name: "Delivery overview", exact: true }),
  ).toBeVisible();
  const [profile] =
    await data.sql`select p.role,w.name from public.profiles p join public.workspaces w on w.id=p.workspace_id where p.email=${data.invitedEmail}`;
  expect(profile).toMatchObject({
    role: "owner",
    name: `Signup studio ${data.runId}`,
  });
  await page.getByRole("button", { name: "Log out", exact: true }).click();
  await expect(page).toHaveURL(`${appUrl}/login`);
  await signIn(page, {
    ...data.owner,
    email: data.invitedEmail,
    password: data.invitedPassword,
  });
  await expect(
    page.getByRole("heading", { name: "Delivery overview", exact: true }),
  ).toBeVisible();
});

test("both demo buttons authenticate real local accounts", async ({
  page,
  data,
}) => {
  const config = getE2EConfig();
  const admin = createClient(config.supabaseUrl, config.serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const owner = await data.createAccount(
    "demo-owner",
    "owner",
    undefined,
    "admin@deliverflow.demo",
  );
  const client = await data.createAccount(
    "demo-client",
    "client",
    data.owner.workspaceId,
    "client@deliverflow.demo",
  );
  for (const account of [owner, client]) {
    const { error } = await admin.auth.admin.updateUserById(account.id, {
      password: "Demo123456!",
    });
    if (error) throw error;
  }
  await data.sql`insert into public.clients(workspace_id,profile_id,company_name,contact_name,email,status) values (${data.owner.workspaceId},${client.id},'Demo company','Demo client',${client.email},'active')`;
  await page.goto("/login");
  await page
    .getByRole("button", { name: "View admin demo", exact: true })
    .click();
  await expect(page).toHaveURL(`${appUrl}/admin/dashboard`);
  await expect(
    page.getByRole("heading", { name: "Delivery overview", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Log out", exact: true }).click();
  await expect(page).toHaveURL(`${appUrl}/login`);
  await page
    .getByRole("button", { name: "View client demo", exact: true })
    .click();
  await expect(page).toHaveURL(`${appUrl}/client/overview`);
  await expect(
    page.getByRole("heading", { name: "No active projects yet", exact: true }),
  ).toBeVisible();
});

test("cookie restoration, logout across tabs, role redirects and safe next navigation", async ({
  page,
  context,
  data,
}) => {
  const project = await data.project(data.client, "Isolated client delivery");
  await signIn(page, data.owner);
  const cookies = await context.cookies();
  expect(
    cookies.filter((c) => c.name.startsWith("sb-")).length,
  ).toBeGreaterThan(0);
  const sessionCookieFlags = cookies
    .filter((cookie) => cookie.name.startsWith("sb-"))
    .map(({ name, httpOnly, sameSite }) => ({ name, httpOnly, sameSite }));
  // A failed policy check still fails the test while the lifecycle can finish.
  expect.soft(sessionCookieFlags).toEqual(
    sessionCookieFlags.map((cookie) => ({
      ...cookie,
      httpOnly: true,
      sameSite: "Lax",
    })),
  );
  expect(
    await page.evaluate(() =>
      Object.keys(localStorage).some((key) => key.startsWith("sb-")),
    ),
  ).toBe(false);
  const other = await context.newPage();
  await other.goto("/admin/clients");
  await expect(
    other.getByRole("heading", { name: "Manage client accounts" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Log out", exact: true }).click();
  await expect(page).toHaveURL(`${appUrl}/login`);
  await expect(other).toHaveURL(/\/login\?next=/);
  await expect(
    other.getByRole("heading", { name: "Manage client accounts" }),
  ).toHaveCount(0);
  await signIn(page, data.client);
  await page.goto("/admin/dashboard");
  await expect(page).toHaveURL(`${appUrl}/client/overview`);
  await page.goto(`/client/project/${project.id}`);
  await expect(page).toHaveURL(
    `${appUrl}/client/project?projectId=${project.id}`,
  );
  await page.reload();
  await expect(
    page.getByRole("heading", { name: project.name, exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Log out", exact: true }).click();
  await page.goto("/login?next=%2F%2Fevil.example");
  await page
    .getByLabel("Email address", { exact: true })
    .fill(data.owner.email);
  await page.getByLabel("Password", { exact: true }).fill(data.owner.password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(`${appUrl}/admin/dashboard`);
});

test("notification reads update both the page and bell, and notes persist", async ({
  page,
  data,
}) => {
  await data.sql`insert into public.notifications(workspace_id,recipient_profile_id,type,title,message) values (${data.owner.workspaceId},${data.owner.id},'feedback_submitted','Review the client feedback','New feedback is ready.')`;
  await signIn(page, data.owner);
  await page.goto("/admin/notifications");
  await expect(
    page.getByRole("button", { name: "1 unread notifications", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Mark all as read", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Notifications", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("Everything is up to date", { exact: true }),
  ).toBeVisible();
  const [read] =
    await data.sql`select read_at from public.notifications where recipient_profile_id=${data.owner.id}`;
  expect(read.read_at).not.toBeNull();
  await page.goto("/admin/notes");
  await page
    .getByPlaceholder("Write a note...")
    .fill("Check final client handoff.");
  await page.getByRole("button", { name: "Save note", exact: true }).click();
  await expect(
    page.getByText("Check final client handoff.", { exact: true }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByText("Check final client handoff.", { exact: true }),
  ).toBeVisible();
});

test("public prerendering preserves content without scripts, unknown routes and authentication errors", async ({
  browser,
  page,
}) => {
  const context = await browser.newContext({
    baseURL: appUrl,
    javaScriptEnabled: false,
  });
  try {
    const staticPage = await context.newPage();
    await staticPage.goto("/");
    await expect(staticPage.getByRole("heading").first()).toBeVisible();
    await expect(staticPage).toHaveTitle(
      "Client delivery, made clear | DeliverFlow",
    );
    await staticPage.goto("/login");
    await expect(staticPage.getByLabel("Email address")).toBeVisible();
    await staticPage.goto("/signup");
    await expect(staticPage.getByLabel("Workspace name")).toBeVisible();
    const missing = await staticPage.goto("/unknown-route");
    expect(missing?.status()).toBe(404);
    await expect(
      staticPage.getByRole("heading", { name: "404", exact: true }),
    ).toBeVisible();
    await expect(staticPage).toHaveTitle("DeliverFlow");
  } finally {
    await context.close();
  }
  await page.goto("/unknown-route");
  await expect(
    page.getByRole("heading", { name: "404", exact: true }),
  ).toBeVisible();
  await page.goto("/login");
  await page.getByLabel("Email address").fill("missing@deliverflow.test");
  await page.getByLabel("Password", { exact: true }).fill("Incorrect-password");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(
    page.getByText("Email or password is incorrect.", { exact: true }),
  ).toBeVisible();
});
