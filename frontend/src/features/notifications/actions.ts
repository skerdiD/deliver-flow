import { mutate } from "@/api/mutations";

export type NotificationActionResult = {
  success: boolean;
  message: string;
  actionUrl?: string | null;
  updatedCount?: number;
};

export async function markNotificationAsReadAction(input: {
  notificationId: string;
}): Promise<NotificationActionResult> {
  return mutate(
    `/notifications/${encodeURIComponent(input.notificationId)}/read`,
    "POST",
    input,
  );
}

export async function markAllNotificationsAsReadAction(): Promise<NotificationActionResult> {
  return mutate(`/notifications/read-all`, "POST", {});
}
