import { defineConfig, devices } from "@playwright/test";
import react from "./playwright.react.config";

const webkitEndpoint = process.env.E2E_WEBKIT_WS_ENDPOINT;
if (webkitEndpoint && webkitEndpoint !== "ws://127.0.0.1:3333")
  throw new Error(
    "The optional WebKit server must use the dedicated loopback endpoint.",
  );

export default defineConfig({
  ...react,
  outputDir: "test-results/cross-browser",
  reporter: [
    ["list"],
    [
      "json",
      {
        outputFile:
          process.env.PLAYWRIGHT_JSON_OUTPUT_FILE ??
          "docs/migration/evidence/phase4/browser-results.json",
      },
    ],
  ],
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    { name: "firefox", use: { ...devices["Desktop Firefox"] } },
    {
      name: "webkit",
      use: {
        ...devices["Desktop Safari"],
        ...(webkitEndpoint
          ? {
              connectOptions: {
                wsEndpoint: webkitEndpoint,
                exposeNetwork: "<loopback>",
              },
            }
          : {}),
      },
    },
  ],
});
