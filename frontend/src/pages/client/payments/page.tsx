import { getClientProject, getSelectedClientProject } from "@/api/queries";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { ClientPaymentSummary } from "@/features/client/portal/client-payment-summary";
import { redirect } from "@/lib/navigation";
import { WalletCards } from "lucide-react";
import { useLoaderData, type LoaderFunctionArgs } from "react-router";
export const metadata = {
  title: "Payments",
};
export async function loader({ request }: LoaderFunctionArgs) {
  const selection = await getSelectedClientProject(
    new URL(request.url).searchParams.get("projectId"),
    request.signal,
  );
  const id = selection.selectedProjectId;
  if (selection.didFallback && id)
    redirect(`/client/payments?projectId=${encodeURIComponent(id)}`);
  const project = id
    ? await getClientProject(id, "payments", request.signal)
    : null;
  return { project };
}
export default function ClientPaymentsPage() {
  const { project } = useLoaderData<typeof loader>();
  if (project) {
    return (
      <div className="space-y-6">
        <PageHeader
          eyebrow="Payments"
          title={`${project.name} payments`}
          description="See what has been paid, what remains, and which milestone payment is next."
        />

        <ClientPaymentSummary project={project} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Payments"
        title="Project payment status"
        description="See what has been paid, what remains, and which milestone payment is next."
      />

      <EmptyState
        icon={WalletCards}
        title="No active projects yet"
        description="Payment details will show here after a project and payment schedule are added."
      />
    </div>
  );
}
