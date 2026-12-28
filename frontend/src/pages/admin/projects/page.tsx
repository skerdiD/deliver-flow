import type { LoaderFunctionArgs } from "react-router";
import { getAdminProjects } from "@/api/queries";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { ProjectsTable } from "@/features/admin/projects/projects-table";
import { Plus } from "lucide-react";
import { Link, useLoaderData } from "react-router";
export const metadata = {
  title: "Projects",
};
export async function loader({ request }: LoaderFunctionArgs) {
  const projects = await getAdminProjects(request.signal);
  return { projects };
}
export default function AdminProjectsPage() {
  const { projects } = useLoaderData<typeof loader>();

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Projects"
        title="Manage delivery work"
        description="Create projects, assign clients, track progress, and keep delivery decisions in one place."
      >
        <Button asChild>
          <Link to="/admin/projects/new">
            <Plus className="mr-2 size-4" />
            New project
          </Link>
        </Button>
      </PageHeader>

      <ProjectsTable projects={projects} />
    </div>
  );
}
