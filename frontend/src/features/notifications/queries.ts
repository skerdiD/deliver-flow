import { useQuery } from "@tanstack/react-query";
import { NotificationCenterStateSchema } from "@deliverflow/shared/schemas/responses";
import { featureQuery } from "@/api/queries";
import type { NotificationCenterState } from "./types";

export function useNotificationCenterQuery(
  limit: number,
  initialData: NotificationCenterState,
) {
  return useQuery({
    ...featureQuery(
      `/notifications/center?limit=${limit}`,
      NotificationCenterStateSchema,
    ),
    initialData,
  });
}
