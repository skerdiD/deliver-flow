import { getClientPortalDashboardState } from "@/api/queries";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { ClientOverview } from "@/features/client/portal/client-overview";
import { redirect } from "@/lib/navigation";
import { FolderOpen } from "lucide-react";
import { useLoaderData, type LoaderFunctionArgs } from "react-router";
export const metadata = {
  title: "Overview",
};

export async function loader({ request }: LoaderFunctionArgs) {
  const { projects } = await getClientPortalDashboardState(request.signal);
  const id = new URL(request.url).searchParams.get("projectId");
  const selected = id ? projects.find((p) => p.id === id) : null;
  if (id && !selected) redirect("/client/overview");
  return { projects, visibleProjects: selected ? [selected] : projects };
}
export default function ClientOverviewPage() {
  const { projects, visibleProjects } = useLoaderData<typeof loader>();
  if (projects.length === 0) {
    return (
      <div className="space-y-6">
        <PageHeader
          eyebrow="Client portal"
          title="Overview"
          description="Check progress, approvals, files, payments, and updates across your active projects."
        />

        <EmptyState
          icon={FolderOpen}
          title="No active projects yet"
          description="Your project updates will appear here after an active project is connected to your portal."
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Client portal"
        title="Overview"
        description="Check progress, approvals, files, payments, and updates across your active projects."
      />

      <ClientOverview projects={visibleProjects} />
    </div>
  );
}
