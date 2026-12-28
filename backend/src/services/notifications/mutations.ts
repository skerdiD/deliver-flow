import { notificationIdSchema } from "../../../../shared/src/schemas/notifications.js";

import {
  markAllNotificationsAsReadForCurrentUser,
  markNotificationAsReadForCurrentUser,
} from "./notification-service.js";

export type NotificationActionResult = {
  success: boolean;
  message: string;
  actionUrl?: string | null;
  updatedCount?: number;
};

export async function markNotificationAsReadAction(input: {
  notificationId: string;
}): Promise<NotificationActionResult> {
  const parsed = notificationIdSchema.safeParse(input);

  if (!parsed.success) {
    return {
      success: false,
      message: "Notification request is invalid.",
    };
  }

  const result = await markNotificationAsReadForCurrentUser(
    parsed.data.notificationId,
  );

  return {
    success: true,
    message: result.updated
      ? "Notification marked as read."
      : "Notification already read.",
    actionUrl: result.actionUrl,
    updatedCount: result.updated ? 1 : 0,
  };
}

export async function markAllNotificationsAsReadAction(): Promise<NotificationActionResult> {
  const result = await markAllNotificationsAsReadForCurrentUser();

  return {
    success: true,
    message:
      result.updatedCount > 0
        ? "Notifications marked as read."
        : "No unread notifications to update.",
    updatedCount: result.updatedCount,
  };
}
