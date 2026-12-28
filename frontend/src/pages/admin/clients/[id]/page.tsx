import { getAdminClientById } from "@/api/queries";
import { Button } from "@/components/ui/button";
import { ClientDetailCard } from "@/features/admin/clients/client-detail-card";
import { ClientProjectsTable } from "@/features/admin/clients/client-projects-table";
import { notFound } from "@/lib/navigation";
import { ArrowLeft, Pencil } from "lucide-react";
import { Link, useLoaderData, type LoaderFunctionArgs } from "react-router";
export const metadata = {
  title: "Client Profile",
};
export async function loader({ params, request }: LoaderFunctionArgs) {
  const { id } = params;
  const client = await getAdminClientById(id, request.signal);
  if (!client) {
    notFound();
  }
  return { id, client };
}
export default function ClientProfilePage() {
  const { client } = useLoaderData<typeof loader>();

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <Button variant="outline" asChild>
          <Link to="/admin/clients">
            <ArrowLeft className="mr-2 size-4" />
            Back to clients
          </Link>
        </Button>

        <Button asChild>
          <Link to={`/admin/clients/${client.id}/edit`}>
            <Pencil className="mr-2 size-4" />
            Edit Client
          </Link>
        </Button>
      </div>

      <ClientDetailCard client={client} />

      <ClientProjectsTable projects={client.projects} />
    </div>
  );
}
