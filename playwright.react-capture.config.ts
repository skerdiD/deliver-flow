import { defineConfig } from "@playwright/test";
import react from "./playwright.react.config";
export default defineConfig({
  ...react,
  testDir: "./scripts/phase3",
  testMatch: "*.capture.ts",
  timeout: 600_000,
  reporter: [["list"]],
  outputDir: "test-results/react-capture",
  use: { ...react.use, video: "off", trace: "off" },
});
