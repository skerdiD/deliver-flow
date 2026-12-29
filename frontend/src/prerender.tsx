import { renderToString } from "react-dom/server";
import { createMemoryRouter, RouterProvider } from "react-router";
import { QueryClientProvider } from "@tanstack/react-query";
import { createQueryClient } from "@/lib/query-client";
import { ThemeProvider } from "@/components/theme/theme-provider";
import Home from "@/pages/home";
import Login from "@/pages/login/page";
import Signup from "@/pages/signup/page";
import { NotFound } from "@/routes/root";

export function renderPublic(path: string) {
  const router = createMemoryRouter(
    [
      { path: "/", Component: Home },
      { path: "/login", Component: Login },
      { path: "/signup", Component: Signup },
      { path: "/404", Component: NotFound },
    ],
    { initialEntries: [path] },
  );
  try {
    return renderToString(
      <QueryClientProvider client={createQueryClient()}>
        <ThemeProvider>
          <RouterProvider router={router} />
        </ThemeProvider>
      </QueryClientProvider>,
    );
  } finally {
    router.dispose();
  }
}
