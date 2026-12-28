import { useRouteError, useRevalidator } from "react-router";
import AnalyticsError from "@/pages/admin/analytics/error";
export function AnalyticsRouteError() {
  const error = useRouteError();
  const { revalidate } = useRevalidator();
  return (
    <AnalyticsError
      error={
        error instanceof Error ? error : new Error("Analytics could not load")
      }
      reset={() => {
        void revalidate();
      }}
    />
  );
}
