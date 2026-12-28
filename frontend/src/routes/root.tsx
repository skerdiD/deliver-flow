import { ApiError } from "@/api/client";
import { ErrorView } from "@/components/error-view";
import SignupLoading from "@/pages/signup/loading";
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
  const title = handle?.title ? `${handle.title} | DeliverFlow` : "DeliverFlow";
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
    main.scrollTop = saved ?? 0;
    return () => {
      positions.set(location.key, main.scrollTop);
    };
  }, [location.key]);
  return (
    <>
      <title>{title}</title>
      <meta name="description" content={description} />
      <meta
        name="robots"
        content={isPrivate ? "noindex, nofollow" : "index, follow"}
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
export function NotFound() {
  return (
    <div
      style={{
        fontFamily: "system-ui,sans-serif",
        height: "100vh",
        textAlign: "center",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <div>
        <h1
          style={{
            display: "inline-block",
            margin: "0 20px 0 0",
            padding: "0 23px 0 0",
            fontSize: 24,
            fontWeight: 500,
            verticalAlign: "top",
            lineHeight: "49px",
            borderRight: "1px solid rgba(128,128,128,.3)",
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
    return <NotFound />;
  return <ErrorView reset={() => window.location.reload()} />;
}
