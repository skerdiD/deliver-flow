import { expect, test } from "@playwright/test";

import { e2eAuth, hasCredentials, signIn } from "./support/auth";
import { gotoAndMeasureLayout } from "./support/layout";

test.describe("admin desktop table overflow", () => {
  test.use({ viewport: { width: 1440, height: 1000 } });

  test.skip(
    !hasCredentials(e2eAuth.owner),
    "Set E2E_ADMIN_EMAIL and E2E_ADMIN_PASSWORD to run authenticated admin desktop overflow checks.",
  );

  test("admin table pages fit without horizontal scrolling", async ({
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
      const measurement = await gotoAndMeasureLayout(page, route, {
        includeTables: true,
      });
      const overflowingTables = measurement.tableContainers.filter(
        (table) => table.scrollWidth > table.clientWidth + 2,
      );

      expect(
        measurement.scrollWidth,
        `${route} overflows the viewport`,
      ).toBeLessThanOrEqual(measurement.clientWidth + 2);
      expect(
        overflowingTables,
        `${route} contains an overflowing table`,
      ).toEqual([]);
    }

    await gotoAndMeasureLayout(page, "/admin/clients", {
      includeTables: true,
    });
    const clientHrefs = await page
      .locator('a[href^="/admin/clients/"]')
      .evaluateAll((links) =>
        links
          .map((link) => (link as HTMLAnchorElement).getAttribute("href"))
          .filter((href): href is string => Boolean(href)),
      );
    const clientDetailHref = clientHrefs.find((href) =>
      /^\/admin\/clients\/[^/]+$/.test(href),
    );

    if (clientDetailHref) {
      const measurement = await gotoAndMeasureLayout(page, clientDetailHref, {
        includeTables: true,
      });
      const overflowingTables = measurement.tableContainers.filter(
        (table) => table.scrollWidth > table.clientWidth + 2,
      );

      expect(measurement.scrollWidth).toBeLessThanOrEqual(
        measurement.clientWidth + 2,
      );
      expect(overflowingTables).toEqual([]);
    }
  });
});
