import { defineConfig } from "@playwright/test";
import legacy from "./playwright.config";
export default defineConfig({
  ...legacy,
  testDir: "./e2e-react",
  timeout: 60_000,
  retries: 0,
  outputDir: "test-results/react",
  webServer: { ...legacy.webServer, command: "npm run e2e:react:serve" },
});
