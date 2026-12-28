import type { LoaderFunctionArgs } from "react-router";
import { getAdminClientInvites, getAdminClients } from "@/api/queries";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { ClientInvitePanel } from "@/features/admin/clients/client-invite-panel";
import { ClientsTable } from "@/features/admin/clients/clients-table";
import { Plus } from "lucide-react";
import { Link, useLoaderData } from "react-router";
export const metadata = {
  title: "Clients",
};
export async function loader({ request }: LoaderFunctionArgs) {
  const [clients, invites] = await Promise.all([
    getAdminClients(request.signal),
    getAdminClientInvites(request.signal),
  ]);
  return { clients, invites };
}
export default function AdminClientsPage() {
  const { clients, invites } = useLoaderData<typeof loader>();

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Clients"
        title="Manage client accounts"
        description="Keep client details, project access, payments, and latest activity organized in one place."
      >
        <Button asChild>
          <Link to="/admin/clients/new">
            <Plus className="mr-2 size-4" />
            Add Client
          </Link>
        </Button>
      </PageHeader>

      <ClientInvitePanel invites={invites} />

      <ClientsTable clients={clients} />
    </div>
  );
}
