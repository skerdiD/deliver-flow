import { prefetchClientRoute } from "@/api/prefetch";
import { useMemo } from "react";
import {
  redirect as routeRedirect,
  useLocation,
  useNavigate,
  useRevalidator,
  useSearchParams,
} from "react-router";

export function useAppNavigation() {
  const navigate = useNavigate();
  const { revalidate } = useRevalidator();
  return useMemo(
    () => ({
      push: (to: string, options?: { scroll?: boolean }) => {
        void navigate(to, {
          preventScrollReset: options?.scroll === false,
          state: { preserveDashboardScroll: options?.scroll === false },
        });
      },
      replace: (to: string, options?: { scroll?: boolean }) => {
        void navigate(to, {
          replace: true,
          preventScrollReset: options?.scroll === false,
          state: { preserveDashboardScroll: options?.scroll === false },
        });
      },
      refresh: () => {
        void revalidate();
      },
      back: () => {
        void navigate(-1);
      },
      prefetch: prefetchClientRoute,
    }),
    [navigate, revalidate],
  );
}
export function useRoutePathname() {
  return useLocation().pathname;
}
export function useRouteSearchParams() {
  return useSearchParams()[0];
}
export function redirect(to: string): never {
  throw routeRedirect(to);
}
export function notFound(): never {
  throw new Response("Not found", { status: 404 });
}

export function safeNextPath(value: string | null) {
  if (
    !value ||
    !value.startsWith("/") ||
    value.startsWith("//") ||
    value.includes("\\") ||
    Array.from(value).some((char) => char.charCodeAt(0) <= 32)
  )
    return "/";
  return value;
}
