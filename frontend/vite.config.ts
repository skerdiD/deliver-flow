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
      configurePreviewServer(server) {
        server.middlewares.use((request, response, next) => {
          const pathname = new URL(request.url ?? "/", "http://localhost")
            .pathname;
          if (
            request.method === "GET" &&
            /^\/(login|signup)\/?$/.test(pathname)
          ) {
            request.url = `${pathname.replace(/\/$/, "")}/index.html`;
          }
          if (
            request.method === "GET" &&
            request.headers.accept?.includes("text/html") &&
            !["/", "/login", "/signup", "/login/", "/signup/"].includes(
              pathname,
            ) &&
            !/\.(?:ico|svg|png|jpe?g|webp|js|css|woff2?|map|json|html)$/i.test(
              pathname,
            ) &&
            !pathname.startsWith("/api/") &&
            pathname !== "/api"
          ) {
            const applicationPath =
              /^\/(?:admin|client)(?:\/|$)/.test(pathname) ||
              /^\/invite\/[^/]+\/?$/.test(pathname);
            if (!applicationPath) {
              response.statusCode = 404;
              response.setHeader("Content-Type", "text/html; charset=utf-8");
              response.end(
                readFileSync(new URL("./dist/404.html", import.meta.url)),
              );
              return;
            }
            request.url = "/app.html";
          }
          next();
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
    },
  },
  server: {
    port: 5173,
    strictPort: true,
    proxy: { "/api": { target: "http://127.0.0.1:4000", changeOrigin: false } },
  },
  build: { target: "es2022" },
});
