import { useLoaderData } from "react-router";

import { PageHeader } from "@/components/shared/page-header";
import { ClientSettingsPage } from "@/features/client/portal/client-settings-page";
import { requireRole } from "@/routes/session";

export const metadata = {
  title: "Settings",
};

export async function loader() {
  const profile = await requireRole("client");
  return { profile };
}
export default function ClientSettingsRoute() {
  const { profile } = useLoaderData<typeof loader>();
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Settings"
        title="Client portal settings"
        description="Basic account details for your client portal."
      />

      <ClientSettingsPage
        fullName={profile.full_name}
        email={profile.email}
        createdAt={profile.created_at}
      />
    </div>
  );
}
