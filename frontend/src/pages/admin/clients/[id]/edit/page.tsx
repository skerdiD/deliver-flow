import { getAdminClientById } from "@/api/queries";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { updateClientAction } from "@/features/admin/clients/actions";
import { ClientForm } from "@/features/admin/clients/client-form";
import { notFound } from "@/lib/navigation";
import { ArrowLeft } from "lucide-react";
import { Link, useLoaderData, type LoaderFunctionArgs } from "react-router";
export const metadata = {
  title: "Edit Client",
};
export async function loader({ params, request }: LoaderFunctionArgs) {
  const { id } = params;
  const client = await getAdminClientById(id, request.signal);
  if (!client) {
    notFound();
  }

  return { id, client };
}
export default function EditClientPage() {
  const { client } = useLoaderData<typeof loader>();
  const submitAction = updateClientAction.bind(null, client.id);
  return (
    <div className="space-y-6">
      <Button variant="outline" asChild>
        <Link to={`/admin/clients/${client.id}`}>
          <ArrowLeft className="mr-2 size-4" />
          Back to profile
        </Link>
      </Button>

      <PageHeader
        eyebrow="Edit client"
        title={`Update ${client.name}`}
        description="Change the client details used across the Owner workspace."
      />

      <ClientForm
        mode="edit"
        submitAction={submitAction}
        defaultValues={{
          name: client.name,
          email: client.email,
          company: client.company ?? "",
          status: client.status,
        }}
      />
    </div>
  );
}
