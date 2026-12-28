import type { LoaderFunctionArgs } from "react-router";
import { getAdminDashboardData } from "@/api/queries";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { routes } from "@/config/routes";
import { ActivityTimeline } from "@/features/admin/dashboard/activity-timeline";
import { AdminDashboardStats } from "@/features/admin/dashboard/admin-dashboard-stats";
import { DashboardQuickActions } from "@/features/admin/dashboard/dashboard-quick-actions";
import { NeedsAttentionPanel } from "@/features/admin/dashboard/needs-attention-panel";
import { PaymentSummaryCard } from "@/features/admin/dashboard/payment-summary-card";
import { ProjectProgressOverview } from "@/features/admin/dashboard/project-progress-overview";
import { RecentFeedbackPanel } from "@/features/admin/dashboard/recent-feedback-panel";
import { ArrowUpRight, Plus } from "lucide-react";
import { Link, useLoaderData } from "react-router";
export const metadata = {
  title: "Owner Dashboard",
};
export async function loader({ request }: LoaderFunctionArgs) {
  const dashboard = await getAdminDashboardData(request.signal);
  return { dashboard };
}
export default function AdminDashboardPage() {
  const { dashboard } = useLoaderData<typeof loader>();

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Owner workspace"
        title="Delivery overview"
        description="Projects that need attention, milestones ready for review, client feedback, and payments still open."
      >
        <Button asChild variant="outline">
          <Link to={routes.admin.projects}>
            Review projects
            <ArrowUpRight className="ml-2 size-4" />
          </Link>
        </Button>
        <Button asChild className="gap-2">
          <Link to="/admin/projects/new">
            <Plus className="size-4" />
            New project
          </Link>
        </Button>
      </PageHeader>

      <AdminDashboardStats metrics={dashboard.metrics} />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.6fr)_minmax(360px,0.9fr)]">
        <NeedsAttentionPanel items={dashboard.attentionItems} />
        <RecentFeedbackPanel feedback={dashboard.recentFeedback} />
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <ProjectProgressOverview projects={dashboard.projectProgress} />
        <PaymentSummaryCard payments={dashboard.paymentSummary} />
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.15fr)_minmax(420px,0.85fr)] xl:items-start">
        <ActivityTimeline activities={dashboard.activity} />
        <DashboardQuickActions actions={dashboard.quickActions} />
      </div>
    </div>
  );
}
