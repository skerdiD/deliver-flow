import type { LoaderFunctionArgs } from "react-router";
import { getAdminWorkspaceSettingsData } from "@/api/queries";
import { PageHeader } from "@/components/shared/page-header";
import { WorkspaceSettingsPage } from "@/features/admin/settings/workspace-settings-page";
import { useLoaderData } from "react-router";
export const metadata = {
  title: "Workspace settings",
};
export async function loader({ request }: LoaderFunctionArgs) {
  const data = await getAdminWorkspaceSettingsData(request.signal);
  return { data };
}
export default function AdminWorkspaceSettingsRoute() {
  const { data } = useLoaderData<typeof loader>();

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Settings"
        title="Workspace settings"
        description="Manage the core details for this DeliverFlow workspace."
      />

      <WorkspaceSettingsPage data={data} />
    </div>
  );
}
