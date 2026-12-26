import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    tsconfigPaths: true,
  },
  test: {
    environment: "node",
    exclude: ["tests/integration/**", "node_modules/**", ".next/**", "frontend/**", "backend/**", "shared/**"],
    globals: false,
  },
});
