import { getClientProject, getSelectedClientProject } from "@/api/queries";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { ApprovalActionsCard } from "@/features/client/portal/approval-actions-card";
import { redirect } from "@/lib/navigation";
import { BadgeCheck } from "lucide-react";
import { useLoaderData, type LoaderFunctionArgs } from "react-router";
export const metadata = {
  title: "Approvals",
};
export async function loader({ request }: LoaderFunctionArgs) {
  const selection = await getSelectedClientProject(
    new URL(request.url).searchParams.get("projectId"),
    request.signal,
  );
  const id = selection.selectedProjectId;
  if (selection.didFallback && id)
    redirect(`/client/approvals?projectId=${encodeURIComponent(id)}`);
  const project = id
    ? await getClientProject(id, "approvals", request.signal)
    : null;
  return { project };
}
export default function ClientApprovalsPage() {
  const { project } = useLoaderData<typeof loader>();
  if (project) {
    return (
      <div className="space-y-6">
        <PageHeader
          eyebrow="Approvals"
          title={`${project.name} milestone reviews`}
          description="Review work that needs your sign-off, approve it, or ask for changes."
        />

        <ApprovalActionsCard
          projectId={project.id}
          approvals={project.approvals}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Approvals"
        title="Milestone reviews"
        description="Review work that needs your sign-off, approve it, or ask for changes."
      />

      <EmptyState
        icon={BadgeCheck}
        title="No active projects yet"
        description="Approval requests will show here after a project is added to your portal."
      />
    </div>
  );
}
