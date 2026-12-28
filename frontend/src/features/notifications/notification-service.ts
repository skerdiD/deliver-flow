import type {
  NotificationEntityType,
  NotificationType,
} from "@/features/notifications/types";
export type CreateNotificationInput = {
  workspaceId: string;
  recipientProfileId: string;
  actorProfileId?: string | null;
  projectId?: string | null;
  type: NotificationType;
  title: string;
  message: string;
  entityType?: NotificationEntityType | null;
  entityId?: string | null;
  actionUrl?: string | null;
  dedupeKey?: string | null;
};
export type CreateNotificationsForRecipientsInput = Omit<
  CreateNotificationInput,
  "dedupeKey" | "recipientProfileId"
> & {
  dedupeKey?: string | null;
  recipientProfileIds: string[];
  skipActorRecipient?: boolean;
};
