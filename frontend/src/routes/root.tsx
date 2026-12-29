import { ApiError } from "@/api/client";
import { ErrorView } from "@/components/error-view";
import SignupLoading from "@/pages/signup/loading";
import { preserveDashboardScroll } from "@/lib/dashboard-scroll";
import * as Sentry from "@sentry/react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  isRouteErrorResponse,
  Outlet,
  ScrollRestoration,
  useLocation,
  useMatches,
  useNavigation,
  useRevalidator,
  useRouteError,
} from "react-router";

export function RootLayout() {
  const location = useLocation();
  const matches = useMatches();
  const { revalidate } = useRevalidator();
  const navigation = useNavigation();
  const [restoringIdentity, setRestoringIdentity] = useState(false);
  const scrollPositions = useRef(new Map<string, number>());
  const handle = matches
    .map((m) => m.handle)
    .filter(
      (h): h is { title: string } =>
        typeof h === "object" &&
        h !== null &&
        "title" in h &&
        typeof h.title === "string",
    )
    .at(-1);
  const isPrivate = /^\/(admin|client|invite)(\/|$)/.test(location.pathname);
  const isNotFound = matches.some(
    ({ handle }) =>
      typeof handle === "object" &&
      handle !== null &&
      "notFound" in handle &&
      handle.notFound === true,
  );
  const title = isNotFound
    ? "DeliverFlow"
    : handle?.title
      ? `${handle.title} | DeliverFlow`
      : "DeliverFlow";
  const description =
    location.pathname === "/"
      ? "DeliverFlow keeps projects, milestones, files, feedback, approvals, and payments connected in one shared client-delivery workspace."
      : "A client portal and Owner Dashboard for project delivery, updates, approvals, and files.";
  useEffect(() => {
    const refresh = () => {
      void revalidate();
    };
    window.addEventListener("deliverflow:data-changed", refresh);
    return () =>
      window.removeEventListener("deliverflow:data-changed", refresh);
  }, [revalidate]);
  useEffect(() => {
    const restore = () => {
      setRestoringIdentity(true);
      void revalidate().finally(() => setRestoringIdentity(false));
    };
    window.addEventListener("deliverflow:identity-reset", restore);
    return () =>
      window.removeEventListener("deliverflow:identity-reset", restore);
  }, [revalidate]);
  // The retained dashboard scrolls an inner main element. Preserve that history
  // as well as React Router's window restoration for public pages.
  useLayoutEffect(() => {
    const main = document.querySelector(".dashboard-theme main");
    if (!main) return;
    const positions = scrollPositions.current;
    const saved = positions.get(location.key);
    if (saved !== undefined) main.scrollTop = saved;
    else if (!preserveDashboardScroll(location.state)) main.scrollTop = 0;
    return () => {
      positions.set(location.key, main.scrollTop);
    };
  }, [location.key, location.state]);
  return (
    <>
      <title>{title}</title>
      <meta name="description" content={description} />
      <meta
        name="robots"
        content={
          isNotFound
            ? "noindex"
            : isPrivate
              ? "noindex, nofollow"
              : "index, follow"
        }
      />
      <div
        aria-busy={navigation.state !== "idle"}
        style={{ display: "contents" }}
      >
        {restoringIdentity ? null : navigation.state === "loading" &&
          navigation.location?.pathname === "/signup" &&
          location.pathname === "/login" ? (
          <SignupLoading />
        ) : (
          <Outlet />
        )}
      </div>
      <ScrollRestoration />
    </>
  );
}
export function NotFound({ standalone = false }: { standalone?: boolean }) {
  return (
    <div
      style={{
        fontFamily:
          'system-ui,"Segoe UI",Roboto,Helvetica,Arial,sans-serif,"Apple Color Emoji","Segoe UI Emoji"',
        height: "100vh",
        textAlign: "center",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      {standalone ? (
        <>
          <title>DeliverFlow</title>
          <meta name="robots" content="noindex" />
        </>
      ) : null}
      <style>
        {
          "body{color:#000;background:#fff;margin:0}.not-found-divider{border-right:1px solid rgba(0,0,0,.3)}@media (prefers-color-scheme:dark){body{color:#fff;background:#000}.not-found-divider{border-right:1px solid rgba(255,255,255,.3)}}"
        }
      </style>
      <div>
        <h1
          className="not-found-divider"
          style={{
            display: "inline-block",
            margin: "0 20px 0 0",
            padding: "0 23px 0 0",
            fontSize: 24,
            fontWeight: 500,
            verticalAlign: "top",
            lineHeight: "49px",
          }}
        >
          404
        </h1>
        <div style={{ display: "inline-block" }}>
          <h2
            style={{
              fontSize: 14,
              fontWeight: 400,
              lineHeight: "49px",
              margin: 0,
            }}
          >
            This page could not be found.
          </h2>
        </div>
      </div>
    </div>
  );
}
export function RouteError() {
  const error = useRouteError();
  useEffect(() => {
    if (
      !(isRouteErrorResponse(error) && error.status === 404) &&
      !(error instanceof ApiError && error.status === 404)
    )
      Sentry.captureException(error);
  }, [error]);
  if (
    (isRouteErrorResponse(error) && error.status === 404) ||
    (error instanceof ApiError && error.status === 404)
  )
    return <NotFound standalone />;
  return <ErrorView reset={() => window.location.reload()} />;
}
