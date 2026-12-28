import { getAdminProjectById, getProjectClientOptions } from "@/api/queries";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { updateProjectAction } from "@/features/admin/projects/actions";
import { ProjectForm } from "@/features/admin/projects/project-form";
import { notFound } from "@/lib/navigation";
import { ArrowLeft } from "lucide-react";
import { Link, useLoaderData, type LoaderFunctionArgs } from "react-router";
export const metadata = {
  title: "Edit Project",
};
export async function loader({ params, request }: LoaderFunctionArgs) {
  const { id } = params;
  const project = await getAdminProjectById(id, request.signal);
  const clients = await getProjectClientOptions(request.signal);
  if (!project) {
    notFound();
  }

  return { id, project, clients };
}
export default function EditProjectPage() {
  const { project, clients } = useLoaderData<typeof loader>();
  const submitAction = updateProjectAction.bind(null, project.id);
  return (
    <div className="space-y-6">
      <Button variant="outline" asChild>
        <Link to={`/admin/projects/${project.id}`}>
          <ArrowLeft className="mr-2 size-4" />
          Back to project
        </Link>
      </Button>

      <PageHeader
        eyebrow="Edit project"
        title={`Update ${project.name}`}
        description="Change the project details used across the Owner workspace and client portal."
      />

      <ProjectForm
        mode="edit"
        clients={clients}
        submitAction={submitAction}
        defaultValues={{
          name: project.name,
          clientId: project.client.id,
          description: project.description,
          status: project.status,
          progress: project.progress,
          deadline: project.deadline,
          liveDemoUrl: project.liveDemoUrl,
          repositoryUrl: project.repositoryUrl,
          paymentStatus:
            project.paymentStatus === "void" ? "unpaid" : project.paymentStatus,
          budgetDollars: project.budgetCents / 100,
          paidDollars: project.paidCents / 100,
        }}
      />
    </div>
  );
}
