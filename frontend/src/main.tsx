import { ErrorView } from "@/components/error-view";
import { ThemeProvider } from "@/components/theme/theme-provider";
import { Toaster } from "@/components/ui/sonner";
import { queryClient } from "@/lib/query-client";
import { router } from "@/routes/router";
import { ErrorBoundary } from "@sentry/react";
import { QueryClientProvider } from "@tanstack/react-query";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import "./instrumentation";
import "./styles/globals.css";

const root = document.getElementById("root");
if (!root) throw new Error("Application mount element is missing.");
// Keep static public content visible while the backend restores its cookie
// session. Protected paths use the empty app.html shell, never private HTML.
if (!router.state.initialized)
  await new Promise<void>((resolve) => {
    const unsubscribe = router.subscribe((state) => {
      if (state.initialized) {
        unsubscribe();
        resolve();
      }
    });
  });
document
  .querySelectorAll("[data-prerender]")
  .forEach((element) => element.remove());
createRoot(root).render(
  <StrictMode>
    <ErrorBoundary
      fallback={({ resetError }) => <ErrorView reset={resetError} />}
    >
      <QueryClientProvider client={queryClient}>
        <ThemeProvider>
          <App />
          <Toaster />
        </ThemeProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  </StrictMode>,
);
