import { createBrowserRouter, Outlet } from "react-router";
import { ErrorView } from "@/components/error-view";

// Product routes remain in Next until their full parity migration. The empty root
// is a mount point, not a replacement landing page or a generic dashboard.
export const router = createBrowserRouter([
  {
    path: "/",
    element: <Outlet />,
    errorElement: <ErrorView reset={() => window.location.reload()} />,
  },
]);
