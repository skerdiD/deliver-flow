import { defineConfig, devices } from "@playwright/test";
import { appUrl, getE2EConfig } from "./e2e/support/environment";

getE2EConfig(); // Fail closed, including in UI mode and when invoked via npx.

export default defineConfig({
  testDir: "./e2e",
  testMatch: "**/*.e2e.ts", // Vitest keeps its existing test/spec discovery unchanged.
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  timeout: 45_000,
  expect: { timeout: 10_000 },
  reporter: [["list"], ["html", { open: "never" }]],
  outputDir: "test-results",
  use: {
    baseURL: appUrl,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    video: "retain-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: "npm run e2e:serve",
    url: `${appUrl}/login`,
    reuseExistingServer: false,
    timeout: 300_000,
    stdout: "pipe",
    stderr: "pipe",
  },
});
