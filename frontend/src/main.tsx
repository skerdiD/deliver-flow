import "./instrumentation";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { QueryClientProvider } from "@tanstack/react-query";
import { ErrorBoundary } from "@sentry/react";
import { ThemeProvider } from "@legacy/components/theme/theme-provider";
import { Toaster } from "@legacy/components/ui/sonner";
import { App } from "./App";
import { ErrorView } from "@/components/error-view";
import { queryClient, updateQueryIdentity } from "@/lib/query-client";
import "./styles/globals.css";

window.addEventListener("deliverflow:session-expired", () =>
  updateQueryIdentity(null),
);
window.addEventListener("storage", (event) => {
  if (event.key === "deliverflow:identity") updateQueryIdentity(null);
});
const root = document.getElementById("root");
if (!root) throw new Error("Application mount element is missing.");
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
