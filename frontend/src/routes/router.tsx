import {
  ClientLayout,
  clientLoader,
  OwnerLayout,
  ownerLoader,
} from "@/layouts/protected-layout";
import { redirect } from "@/lib/navigation";
import { updateQueryIdentity } from "@/lib/query-client";
import {
  createBrowserRouter,
  type LoaderFunctionArgs,
  type RouteObject,
} from "react-router";
import { registerNavigation } from "./navigation";
import { NotFound, RootLayout, RouteError } from "./root";
import { requireRole } from "./session";
import { AnalyticsRouteError } from "./analytics-error";

function protectedLoader(
  role: "owner" | "client",
  loader?: (args: LoaderFunctionArgs) => unknown,
) {
  return async (args: LoaderFunctionArgs) => {
    await requireRole(role, args.request.url);
    return loader ? loader(args) : null;
  };
}
const pages = import.meta.glob<{
  default: React.ComponentType;
  loader?: (args: LoaderFunctionArgs) => unknown;
  metadata?: { title?: string };
}>("../pages/**/page.tsx");
function page(path: string, role?: "owner" | "client"): RouteObject {
  const relative = path.replace(/:id/g, "[id]");
  const modulePath = path.startsWith("invite")
    ? "../pages/invite/page.tsx"
    : `../pages/${relative}/page.tsx`;
  return {
    path,
    ...(path === "admin/analytics"
      ? { ErrorBoundary: AnalyticsRouteError }
      : {}),
    lazy: async () => {
      const module = await pages[modulePath]();
      return {
        Component: module.default,
        loader: role ? protectedLoader(role, module.loader) : module.loader,
        handle: { title: module.metadata?.title },
      };
    },
  };
}
const ownerPaths = [
  "admin/analytics",
  "admin/approvals",
  "admin/clients",
  "admin/dashboard",
  "admin/feedback",
  "admin/files",
  "admin/milestones",
  "admin/notes",
  "admin/notifications",
  "admin/payments",
  "admin/projects",
  "admin/settings",
  "admin/clients/new",
  "admin/clients/:id",
  "admin/projects/new",
  "admin/projects/:id",
  "admin/settings/team",
  "admin/settings/workspace",
  "admin/clients/:id/edit",
  "admin/projects/:id/edit",
];
const clientPaths = [
  "overview",
  "project",
  "files",
  "feedback",
  "payments",
  "approvals",
  "notifications",
  "settings",
];
const ownerRoutes = ownerPaths.map((p) => {
  const route = page(p, "owner");
  route.path = p.slice(6);
  return route;
});
ownerRoutes.push(
  { index: true, Component: NotFound, handle: { notFound: true } },
  { path: "*", Component: NotFound, handle: { notFound: true } },
);
ownerRoutes.push({
  path: "tasks",
  loader: protectedLoader("owner", () => redirect("/admin/milestones")),
});
const clientRoutes = clientPaths.map((p) => {
  const route = page(`client/${p}`, "client");
  route.path = p;
  return route;
});
clientRoutes.push(
  { index: true, Component: NotFound, handle: { notFound: true } },
  { path: "*", Component: NotFound, handle: { notFound: true } },
);
clientRoutes.push({
  path: "dashboard",
  loader: protectedLoader("client", () => redirect("/client/overview")),
});
for (const section of ["project", "files", "feedback", "payments"])
  clientRoutes.push({
    path: section + "/:id",
    loader: protectedLoader("client", ({ params }) =>
      redirect(
        `/client/${section}?projectId=${encodeURIComponent(params.id ?? "")}`,
      ),
    ),
  });
export const router = createBrowserRouter([
  {
    path: "/",
    Component: RootLayout,
    ErrorBoundary: RouteError,
    children: [
      {
        index: true,
        lazy: async () => {
          const m = await import("@/pages/home");
          return {
            Component: m.default,
            loader: m.loader,
            handle: { title: "Client delivery, made clear" },
          };
        },
      },
      page("login"),
      page("signup"),
      page("invite/:token"),
      {
        path: "admin",
        Component: OwnerLayout,
        loader: ownerLoader,
        children: ownerRoutes,
      },
      {
        path: "client",
        Component: ClientLayout,
        loader: clientLoader,
        children: clientRoutes,
      },
      { path: "*", Component: NotFound, handle: { notFound: true } },
    ],
  },
]);
registerNavigation(async (to) => {
  await router.navigate(to, { replace: true });
});
window.addEventListener("deliverflow:session-expired", () => {
  if (/^\/(admin|client)(\/|$)/.test(window.location.pathname)) {
    updateQueryIdentity(null);
    void router.navigate(
      `/login?next=${encodeURIComponent(window.location.pathname + window.location.search)}`,
      { replace: true },
    );
  }
});
window.addEventListener("storage", (event) => {
  if (event.key === "deliverflow:identity") {
    updateQueryIdentity(null);
    window.dispatchEvent(new Event("deliverflow:identity-reset"));
  }
});
