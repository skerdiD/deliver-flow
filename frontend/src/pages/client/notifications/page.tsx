import type { LoaderFunctionArgs } from "react-router";
import { useLoaderData } from "react-router";

import { getNotificationCenterState } from "@/api/queries";
import { PageHeader } from "@/components/shared/page-header";
import { NotificationsPage } from "@/features/notifications/notifications-page";

export const metadata = {
  title: "Notifications",
};

export async function loader({ request }: LoaderFunctionArgs) {
  const notificationCenterState = await getNotificationCenterState(
    {
      limit: 50,
    },
    request.signal,
  );
  return { notificationCenterState };
}
export default function ClientNotificationsPage() {
  const { notificationCenterState } = useLoaderData<typeof loader>();
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Notifications"
        title="Client notifications"
        description="See new updates, approval requests, files, and payment reminders without digging through old messages."
      />

      <NotificationsPage
        emptyStateDescription="Project updates, files, approvals, and payment reminders will show here."
        emptyStateTitle="No client notifications yet"
        initialState={notificationCenterState}
      />
    </div>
  );
}
