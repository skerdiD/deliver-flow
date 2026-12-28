import type { LoaderFunctionArgs } from "react-router";
import { getAdminApprovalsPageData } from "@/api/queries";
import { PageHeader } from "@/components/shared/page-header";
import { AdminApprovalsPage } from "@/features/admin/operations/admin-approvals-page";
import { useLoaderData } from "react-router";
export const metadata = {
  title: "Approvals",
};
export async function loader({ request }: LoaderFunctionArgs) {
  const data = await getAdminApprovalsPageData(request.signal);
  return { data };
}
export default function AdminApprovalsRoute() {
  const { data } = useLoaderData<typeof loader>();

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Approvals"
        title="Watch client decisions"
        description="Pending approvals, approved milestones, and requested changes all live here in one clear queue."
      />

      <AdminApprovalsPage data={data} />
    </div>
  );
}
