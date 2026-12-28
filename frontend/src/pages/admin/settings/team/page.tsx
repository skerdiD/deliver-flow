import type { LoaderFunctionArgs } from "react-router";
import { getAdminTeamSettingsData } from "@/api/queries";
import { PageHeader } from "@/components/shared/page-header";
import { TeamSettingsPage } from "@/features/admin/settings/team-settings-page";
import { useLoaderData } from "react-router";
export const metadata = {
  title: "Team settings",
};
export async function loader({ request }: LoaderFunctionArgs) {
  const data = await getAdminTeamSettingsData(request.signal);
  return { data };
}
export default function AdminTeamSettingsRoute() {
  const { data } = useLoaderData<typeof loader>();

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Settings"
        title="Team settings"
        description="Review members who can access this workspace."
      />

      <TeamSettingsPage data={data} />
    </div>
  );
}
