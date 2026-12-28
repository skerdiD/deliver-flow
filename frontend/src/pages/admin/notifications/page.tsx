import type { LoaderFunctionArgs } from "react-router";
import { getNotificationCenterState } from "@/api/queries";
import { PageHeader } from "@/components/shared/page-header";
import { NotificationsPage } from "@/features/notifications/notifications-page";
import { useLoaderData } from "react-router";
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
export default function AdminNotificationsPage() {
  const { notificationCenterState } = useLoaderData<typeof loader>();

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Notifications"
        title="Owner notifications"
        description="Follow client responses, fresh feedback, and important delivery events from one queue."
      />

      <NotificationsPage
        emptyStateDescription="Client responses, feedback, and project events will appear here."
        emptyStateTitle="No owner notifications yet"
        initialState={notificationCenterState}
      />
    </div>
  );
}
