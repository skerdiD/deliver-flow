import { getAdminProjectById } from "@/api/queries";
import { Button } from "@/components/ui/button";
import { ApprovalStatusCard } from "@/features/admin/projects/approval-status-card";
import { ProjectActivityTimeline } from "@/features/admin/projects/project-activity-timeline";
import { ProjectDeliveryOverview } from "@/features/admin/projects/project-delivery-overview";
import { ProjectDetailHeader } from "@/features/admin/projects/project-detail-header";
import { ProjectFeedbackPreview } from "@/features/admin/projects/project-feedback-preview";
import { ProjectFilesCard } from "@/features/admin/projects/project-files-card";
import { ProjectMilestonesCard } from "@/features/admin/projects/project-milestones-card";
import { ProjectPaymentsCard } from "@/features/admin/projects/project-payments-card";
import { ProjectProgressControl } from "@/features/admin/projects/project-progress-control";
import { ProjectUpdatesCard } from "@/features/admin/projects/project-updates-card";
import { notFound } from "@/lib/navigation";
import { ArrowLeft } from "lucide-react";
import { Link, useLoaderData, type LoaderFunctionArgs } from "react-router";
export const metadata = {
  title: "Project Detail",
};
export async function loader({ params, request }: LoaderFunctionArgs) {
  const { id } = params;
  const project = await getAdminProjectById(id, request.signal);
  if (!project) {
    notFound();
  }
  const approvals = project.approvals ?? [project.approval].filter(Boolean);
  return { id, project, approvals };
}
export default function ProjectDetailPage() {
  const { project, approvals } = useLoaderData<typeof loader>();

  return (
    <div className="space-y-8">
      <Button variant="outline" asChild className="w-full sm:w-auto">
        <Link to="/admin/projects">
          <ArrowLeft className="mr-2 size-4" />
          Back to projects
        </Link>
      </Button>

      <ProjectDetailHeader project={project} />
      <ProjectDeliveryOverview project={project} />

      <section className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-950">
            Delivery workspace
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Manage the roadmap, client communication, and approvals.
          </p>
        </div>

        <div className="grid gap-6 xl:grid-cols-12 xl:items-start">
          <div className="min-w-0 space-y-6 xl:col-span-7">
            <ProjectMilestonesCard
              projectId={project.id}
              milestones={project.milestones}
            />

            <ProjectUpdatesCard
              projectId={project.id}
              updates={project.updates}
            />
          </div>

          <div className="min-w-0 space-y-6 xl:col-span-5">
            <ProjectProgressControl
              projectId={project.id}
              progress={project.progress}
              status={project.status}
            />

            <ApprovalStatusCard
              projectId={project.id}
              milestones={project.milestones}
              approvals={approvals}
            />

            <ProjectFeedbackPreview feedback={project.feedback} />
          </div>
        </div>

        <ProjectActivityTimeline activity={project.activity} />
      </section>

      <section className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-950">
            Project operations
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Keep billing records and delivery files organized in one place.
          </p>
        </div>

        <div className="space-y-6">
          <ProjectPaymentsCard
            projectId={project.id}
            payments={project.payments ?? []}
          />

          <ProjectFilesCard
            projectId={project.id}
            files={project.files ?? []}
          />
        </div>
      </section>
    </div>
  );
}
