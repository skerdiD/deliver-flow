import type { LoaderFunctionArgs } from "react-router";
import { getAdminSettingsData } from "@/api/queries";
import { PageHeader } from "@/components/shared/page-header";
import { AdminSettingsPage } from "@/features/admin/operations/admin-settings-page";
import { useLoaderData } from "react-router";
export const metadata = {
  title: "Settings",
};
export async function loader({ request }: LoaderFunctionArgs) {
  const data = await getAdminSettingsData(request.signal);
  return { data };
}
export default function AdminSettingsRoute() {
  const { data } = useLoaderData<typeof loader>();

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Settings"
        title="Owner workspace settings"
        description="Profile details, practical workspace defaults, and delivery preferences in one simple place."
      />

      <AdminSettingsPage data={data} />
    </div>
  );
}
