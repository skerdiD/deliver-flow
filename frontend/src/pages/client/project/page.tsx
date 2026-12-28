import { getClientProject, getSelectedClientProject } from "@/api/queries";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { ClientProjectDetailView } from "@/features/client/portal/client-project-detail-view";
import { redirect } from "@/lib/navigation";
import { FolderOpen } from "lucide-react";
import { useLoaderData, type LoaderFunctionArgs } from "react-router";
export const metadata = {
  title: "Project",
};
export async function loader({ request }: LoaderFunctionArgs) {
  const selection = await getSelectedClientProject(
    new URL(request.url).searchParams.get("projectId"),
    request.signal,
  );
  const id = selection.selectedProjectId;
  if (selection.didFallback && id)
    redirect(`/client/project?projectId=${encodeURIComponent(id)}`);
  const project = id
    ? await getClientProject(id, "project", request.signal)
    : null;
  return { project };
}
export default function ClientProjectPage() {
  const { project } = useLoaderData<typeof loader>();
  if (project) {
    return <ClientProjectDetailView project={project} />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Project"
        title="Project overview"
        description="See the roadmap, review milestones, and track files, payments, and updates in one place."
      />

      <EmptyState
        icon={FolderOpen}
        title="No active projects yet"
        description="You will see project updates here once a project is added to your portal."
      />
    </div>
  );
}
