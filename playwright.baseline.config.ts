import { defineConfig } from "@playwright/test";
import legacy from "./playwright.config";

export default defineConfig({
  ...legacy,
  testDir: "./scripts/baseline",
  testMatch: "*.capture.ts",
  timeout: 600_000,
  retries: 0,
  reporter: [["list"]],
  outputDir: "test-results/baseline",
  use: { ...legacy.use, video: "off", trace: "off" },
});
