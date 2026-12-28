import { mkdir, writeFile } from "node:fs/promises";
import { chromium, test } from "@playwright/test";
test("public routes, validation and protected redirects at three viewports", async () => {
  const origin = "http://127.0.0.1:3210";
  const directory = "docs/migration/evidence/phase3/public";
  await mkdir(directory, { recursive: true });
  const browser = await chromium.launch({ headless: true });
  const evidence = [];
  const viewports = {
    desktop: { width: 1440, height: 900 },
    tablet: { width: 768, height: 1024 },
    mobile: { width: 390, height: 844 },
  };
  try {
    for (const [name, viewport] of Object.entries(viewports)) {
      const context = await browser.newContext({
        viewport,
        colorScheme: "light",
        reducedMotion: "reduce",
      });
      const page = await context.newPage();
      await page.route("**/*", (route) => {
        const url = new URL(route.request().url());
        return url.origin === origin ||
          ["data:", "blob:"].includes(url.protocol)
          ? route.continue()
          : route.abort();
      });
      for (const [label, path] of [
        ["landing", "/"],
        ["login", "/login"],
        ["signup", "/signup"],
        ["login-profile-missing", "/login?error=profile_missing"],
      ]) {
        const response = await page.goto(`${origin}${path}`, {
          waitUntil: "networkidle",
        });
        if (!response?.ok()) throw new Error(`Baseline page failed: ${path}`);
        await page.evaluate(() => document.fonts.ready);
        const file = `${label}-${name}.png`;
        await page.screenshot({
          path: `${directory}/${file}`,
          fullPage: true,
          animations: "disabled",
        });
        evidence.push({
          path,
          viewport,
          file,
          status: response.status(),
          title: await page.title(),
        });
      }
      await page.goto(`${origin}/login`, { waitUntil: "networkidle" });
      await page.getByRole("button", { name: "Sign in", exact: true }).click();
      await page.getByText("Email is required.", { exact: true }).waitFor();
      await page.screenshot({
        path: `${directory}/login-validation-${name}.png`,
        fullPage: true,
      });
      evidence.push({
        path: "/login",
        state: "empty form validation",
        viewport,
        file: `login-validation-${name}.png`,
      });
      for (const path of ["/admin/dashboard", "/client/overview"]) {
        await page.goto(`${origin}${path}`, { waitUntil: "networkidle" });
        if (new URL(page.url()).pathname !== "/login")
          throw new Error("Protected page did not redirect");
        evidence.push({
          path,
          state: "unauthenticated redirect",
          viewport,
          destination:
            new URL(page.url()).pathname + new URL(page.url()).search,
        });
      }
      await context.close();
    }
    await writeFile(
      `${directory}/capture.json`,
      JSON.stringify(
        {
          baseline: "9da3818d20eb0671e17c7bb7b9ae467d2bcb182b",
          capturedAt: new Date().toISOString(),
          browser: await browser.version(),
          data: "Anonymous sessions only; loopback endpoints; external requests blocked.",
          evidence,
        },
        null,
        2,
      ) + "\n",
    );
    console.log(
      `Captured ${evidence.filter((item) => item.file).length} screenshots and ${evidence.filter((item) => item.destination).length} redirect checks.`,
    );
  } finally {
    await browser.close();
  }
});
