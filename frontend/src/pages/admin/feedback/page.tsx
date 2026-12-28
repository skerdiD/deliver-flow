import type { LoaderFunctionArgs } from "react-router";
import { getAdminFeedbackPageData } from "@/api/queries";
import { PageHeader } from "@/components/shared/page-header";
import { AdminFeedbackPage } from "@/features/admin/operations/admin-feedback-page";
import { useLoaderData } from "react-router";
export const metadata = {
  title: "Feedback",
};
export async function loader({ request }: LoaderFunctionArgs) {
  const data = await getAdminFeedbackPageData(request.signal);
  return { data };
}
export default function AdminFeedbackRoute() {
  const { data } = useLoaderData<typeof loader>();

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Feedback"
        title="Review client notes"
        description="Read fresh client feedback, keep the review queue tidy, and close the loop on requested changes."
      />

      <AdminFeedbackPage data={data} />
    </div>
  );
}
