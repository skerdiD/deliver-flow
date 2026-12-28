import type { LoaderFunctionArgs } from "react-router";
import { getAdminPaymentsPageData } from "@/api/queries";
import { PageHeader } from "@/components/shared/page-header";
import { AdminPaymentsPage } from "@/features/admin/operations/admin-payments-page";
import { useLoaderData } from "react-router";
export const metadata = {
  title: "Payments",
};
export async function loader({ request }: LoaderFunctionArgs) {
  const data = await getAdminPaymentsPageData(request.signal);
  return { data };
}
export default function AdminPaymentsRoute() {
  const { data } = useLoaderData<typeof loader>();

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Payments"
        title="Follow invoice status"
        description="See paid work, open balances, and overdue invoices without leaving the Owner workspace."
      />

      <AdminPaymentsPage data={data} />
    </div>
  );
}
