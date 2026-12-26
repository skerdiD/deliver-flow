import { fileURLToPath } from "node:url";
import { readFileSync } from "node:fs";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    {
      name: "preserve-legacy-favicon",
      configureServer(server) {
        server.middlewares.use("/favicon.ico", (_request, response) => {
          response.setHeader("Content-Type", "image/x-icon");
          response.end(
            readFileSync(new URL("../src/app/favicon.ico", import.meta.url)),
          );
        });
      },
      generateBundle() {
        this.emitFile({
          type: "asset",
          fileName: "favicon.ico",
          source: readFileSync(
            new URL("../src/app/favicon.ico", import.meta.url),
          ),
        });
      },
    },
  ],
  publicDir: "../public",
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
      "@legacy": fileURLToPath(new URL("../src", import.meta.url)),
    },
  },
  server: {
    port: 5173,
    strictPort: true,
    proxy: { "/api": { target: "http://127.0.0.1:4000", changeOrigin: false } },
  },
  build: { target: "es2022" },
});
