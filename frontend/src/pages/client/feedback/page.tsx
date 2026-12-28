import { getClientProject, getSelectedClientProject } from "@/api/queries";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { FeedbackForm } from "@/features/client/portal/feedback-form";
import { redirect } from "@/lib/navigation";
import { MessageSquareMore } from "lucide-react";
import { useLoaderData, type LoaderFunctionArgs } from "react-router";
export const metadata = {
  title: "Feedback",
};
export async function loader({ request }: LoaderFunctionArgs) {
  const selection = await getSelectedClientProject(
    new URL(request.url).searchParams.get("projectId"),
    request.signal,
  );
  const id = selection.selectedProjectId;
  if (selection.didFallback && id)
    redirect(`/client/feedback?projectId=${encodeURIComponent(id)}`);
  const project = id
    ? await getClientProject(id, "feedback", request.signal)
    : null;
  return { project };
}
export default function ClientFeedbackPage() {
  const { project } = useLoaderData<typeof loader>();
  if (project) {
    return (
      <div className="space-y-6">
        <PageHeader
          eyebrow="Feedback"
          title={`${project.name} feedback`}
          description="Send feedback so your freelancer knows what to adjust."
        />

        <FeedbackForm projectId={project.id} feedback={project.feedback} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Feedback"
        title="Send project feedback"
        description="Send feedback so your freelancer knows what to adjust."
      />

      <EmptyState
        icon={MessageSquareMore}
        title="No active projects yet"
        description="You can send feedback after a project is added to your portal."
      />
    </div>
  );
}
