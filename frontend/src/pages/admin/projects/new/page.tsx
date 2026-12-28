import type { LoaderFunctionArgs } from "react-router";
import { getProjectClientOptions } from "@/api/queries";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { createProjectAction } from "@/features/admin/projects/actions";
import { ProjectForm } from "@/features/admin/projects/project-form";
import { ArrowLeft } from "lucide-react";
import { Link, useLoaderData } from "react-router";
export const metadata = {
  title: "New Project",
};
export async function loader({ request }: LoaderFunctionArgs) {
  const clients = await getProjectClientOptions(request.signal);
  return { clients };
}
export default function NewProjectPage() {
  const { clients } = useLoaderData<typeof loader>();

  return (
    <div className="space-y-6">
      <Button variant="outline" asChild>
        <Link to="/admin/projects">
          <ArrowLeft className="mr-2 size-4" />
          Back to projects
        </Link>
      </Button>

      <PageHeader
        eyebrow="New project"
        title="Create a delivery workspace"
        description="Set up the client, timeline, budget, and status details before adding milestones, files, approvals, and updates."
      />

      <ProjectForm
        mode="create"
        clients={clients}
        submitAction={createProjectAction}
      />
    </div>
  );
}
