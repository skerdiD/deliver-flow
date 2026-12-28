import * as r from "@deliverflow/shared/schemas/responses";
import { read } from "./query";
export const getNotificationCenterState = (
  { limit = 8 }: { limit?: number } = {},
  signal?: AbortSignal,
) =>
  read(
    `/notifications/center?limit=${limit}`,
    r.NotificationCenterStateSchema,
    signal,
  );
