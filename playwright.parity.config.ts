import { defineConfig } from "@playwright/test";
import react from "./playwright.react.config";

export default defineConfig({
  ...react,
  testDir: "./scripts/phase4",
  testMatch: "*.parity.ts",
  timeout: 900_000,
  outputDir: "test-results/parity",
  reporter: [["list"]],
  use: {
    ...react.use,
    trace: "off",
    video: "off",
    screenshot: "only-on-failure",
  },
  webServer: [
    {
      ...react.webServer,
      command: "npm run e2e:react:serve",
      env: { TZ: "Europe/Berlin" },
    },
    {
      command: "npx tsx scripts/phase4/serve-baseline.mts",
      url: "http://127.0.0.1:3211/login",
      reuseExistingServer: false,
      timeout: 60_000,
      env: { TZ: "Europe/Berlin" },
    },
  ],
});
