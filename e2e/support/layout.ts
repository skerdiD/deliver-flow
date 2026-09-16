import { expect, type Page } from "@playwright/test";

export type LayoutMeasurement = {
  clientWidth: number;
  pathname: string;
  scrollWidth: number;
  tableContainers: Array<{
    clientWidth: number;
    scrollWidth: number;
  }>;
};

function isNavigationRace(error: unknown) {
  return (
    error instanceof Error &&
    (error.message.includes("Execution context was destroyed") ||
      error.message.includes("Cannot find context with specified id"))
  );
}

export async function gotoAndMeasureLayout(
  page: Page,
  route: string,
  options: { includeTables?: boolean } = {},
): Promise<LayoutMeasurement> {
  await page.goto(route, { waitUntil: "domcontentloaded" });
  await expect(page).toHaveURL((url) => url.pathname === route);

  const deadline = Date.now() + 15_000;

  while (Date.now() < deadline) {
    try {
      await page.waitForLoadState("domcontentloaded");
      await page.locator("main").waitFor({ state: "visible" });

      const measurement = await page.evaluate((includeTables) => {
        if (document.fonts.status !== "loaded") {
          return null;
        }

        const documentElement = document.documentElement;
        const body = document.body;
        const scrollWidth = Math.max(
          documentElement.scrollWidth,
          body?.scrollWidth ?? 0,
        );
        const tableContainers = includeTables
          ? Array.from(
              document.querySelectorAll('[data-slot="table-container"]'),
            ).map((element) => ({
              clientWidth: element.clientWidth,
              scrollWidth: element.scrollWidth,
            }))
          : [];

        return {
          clientWidth: documentElement.clientWidth,
          pathname: window.location.pathname,
          scrollWidth,
          tableContainers,
        };
      }, options.includeTables ?? false);

      if (measurement?.pathname === route) {
        return measurement;
      }
    } catch (error) {
      if (!isNavigationRace(error)) {
        throw error;
      }
    }

    await page.waitForTimeout(50);
  }

  throw new Error(`Timed out waiting for ${route} to finish navigating.`);
}
