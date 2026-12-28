import type { LoaderFunctionArgs } from "react-router";
import { getAdminNotes } from "@/api/queries";
import { PageHeader } from "@/components/shared/page-header";
import { AdminNotesPage } from "@/features/admin/notes/admin-notes-page";
import { useLoaderData } from "react-router";
export const metadata = {
  title: "Notes",
};
export async function loader({ request }: LoaderFunctionArgs) {
  const notes = await getAdminNotes(request.signal);
  return { notes };
}
export default function AdminNotesRoute() {
  const { notes } = useLoaderData<typeof loader>();

  return (
    <div className="mx-auto w-full max-w-3xl space-y-6">
      <PageHeader
        eyebrow="Notes"
        title="Private notes"
        description="Quickly write small reminders for yourself."
      />

      <AdminNotesPage notes={notes} />
    </div>
  );
}
