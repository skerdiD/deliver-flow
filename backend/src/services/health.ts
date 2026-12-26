import type { HealthResponse } from "@deliverflow/shared";
export function getHealth(): HealthResponse {
  return { status: "ok", service: "deliverflow-api" };
}
