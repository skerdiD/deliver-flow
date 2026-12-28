import { getClientProject, getSelectedClientProject } from "@/api/queries";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { ClientFilesGrid } from "@/features/client/portal/client-files-grid";
import { redirect } from "@/lib/navigation";
import { FolderOpen } from "lucide-react";
import { useLoaderData, type LoaderFunctionArgs } from "react-router";
export const metadata = {
  title: "Files",
};
export async function loader({ request }: LoaderFunctionArgs) {
  const selection = await getSelectedClientProject(
    new URL(request.url).searchParams.get("projectId"),
    request.signal,
  );
  const id = selection.selectedProjectId;
  if (selection.didFallback && id)
    redirect(`/client/files?projectId=${encodeURIComponent(id)}`);
  const project = id
    ? await getClientProject(id, "files", request.signal)
    : null;
  return { project };
}
export default function ClientFilesPage() {
  const { project } = useLoaderData<typeof loader>();
  if (project) {
    return (
      <div className="space-y-6">
        <PageHeader
          eyebrow="Files"
          title={`${project.name} files`}
          description="Find proposals, designs, briefs, invoices, and delivery files without searching through old messages."
        />

        <ClientFilesGrid files={project.files} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Files"
        title="Project files and documents"
        description="Find proposals, designs, briefs, invoices, and delivery files without searching through old messages."
      />

      <EmptyState
        icon={FolderOpen}
        title="No active projects yet"
        description="Files will show here after a project is added to your portal."
      />
    </div>
  );
}
