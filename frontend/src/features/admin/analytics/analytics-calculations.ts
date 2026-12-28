import { analyticsRanges, type AnalyticsRange } from "./types";
export function getAnalyticsRange(value: string | undefined): AnalyticsRange {
  return analyticsRanges.find((range) => range === value) ?? "6m";
}
