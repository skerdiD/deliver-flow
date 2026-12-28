import type { LoaderFunctionArgs } from "react-router";
import { getAdminMilestonesPageData } from "@/api/queries";
import { PageHeader } from "@/components/shared/page-header";
import { AdminMilestonesPage } from "@/features/admin/operations/admin-milestones-page";
import { useLoaderData } from "react-router";
export const metadata = {
  title: "Milestones",
};
export async function loader({ request }: LoaderFunctionArgs) {
  const data = await getAdminMilestonesPageData(request.signal);
  return { data };
}
export default function AdminMilestonesRoute() {
  const { data } = useLoaderData<typeof loader>();

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Milestones"
        title="Manage delivery roadmap"
        description="Track each client-facing milestone, review state, and recent responses without exposing internal task noise."
      />

      <AdminMilestonesPage data={data} />
    </div>
  );
}
