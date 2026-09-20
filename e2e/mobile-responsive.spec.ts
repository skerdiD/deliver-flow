import { expect, test } from "@playwright/test";

import { e2eAuth, hasCredentials, signIn } from "./support/auth";
import { gotoAndMeasureLayout } from "./support/layout";

test.describe("mobile responsive protected routes", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test.skip(
    !hasCredentials(e2eAuth.owner) || !hasCredentials(e2eAuth.client),
    "Set E2E_ADMIN_EMAIL, E2E_ADMIN_PASSWORD, E2E_CLIENT_EMAIL, and E2E_CLIENT_PASSWORD to run authenticated mobile e2e tests.",
  );

  test("admin routes do not create horizontal overflow on mobile", async ({
    page,
  }) => {
    await signIn(page, e2eAuth.owner);

    const adminRoutes = [
      "/admin/dashboard",
      "/admin/clients",
      "/admin/projects",
      "/admin/milestones",
      "/admin/feedback",
      "/admin/payments",
      "/admin/files",
      "/admin/approvals",
      "/admin/settings",
    ];

    for (const route of adminRoutes) {
      const measurement = await gotoAndMeasureLayout(page, route);
      expect(
        measurement.scrollWidth,
        `${route} overflows the viewport`,
      ).toBeLessThanOrEqual(measurement.clientWidth + 2);
    }

    await gotoAndMeasureLayout(page, "/admin/projects");
    const projectHrefs = await page
      .locator('a[href^="/admin/projects/"]')
      .evaluateAll((links) =>
        links
          .map((link) => (link as HTMLAnchorElement).getAttribute("href"))
          .filter((href): href is string => Boolean(href)),
      );
    const projectDetailHref = projectHrefs.find((href) =>
      /^\/admin\/projects\/[^/]+$/.test(href),
    );

    if (projectDetailHref) {
      const measurement = await gotoAndMeasureLayout(page, projectDetailHref);
      expect(measurement.scrollWidth).toBeLessThanOrEqual(
        measurement.clientWidth + 2,
      );
    }
  });

  test("client routes do not create horizontal overflow on mobile", async ({
    page,
  }) => {
    await signIn(page, e2eAuth.client);

    const clientRoutes = [
      "/client/overview",
      "/client/project",
      "/client/files",
      "/client/feedback",
      "/client/approvals",
      "/client/payments",
    ];

    for (const route of clientRoutes) {
      const measurement = await gotoAndMeasureLayout(page, route);
      expect(
        measurement.scrollWidth,
        `${route} overflows the viewport`,
      ).toBeLessThanOrEqual(measurement.clientWidth + 2);
    }
  });
});
