import type { LoaderFunctionArgs } from "react-router";
import { getAdminFilesPageData } from "@/api/queries";
import { PageHeader } from "@/components/shared/page-header";
import { AdminFilesPage } from "@/features/admin/operations/admin-files-page";
import { useLoaderData } from "react-router";
export const metadata = {
  title: "Files",
};
export async function loader({ request }: LoaderFunctionArgs) {
  const data = await getAdminFilesPageData(request.signal);
  return { data };
}
export default function AdminFilesRoute() {
  const { data } = useLoaderData<typeof loader>();

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Files"
        title="Review project files"
        description="Keep project files organized and check what clients can see."
      />

      <AdminFilesPage data={data} />
    </div>
  );
}
