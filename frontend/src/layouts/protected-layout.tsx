import {
  getAdminQuickActionProjects,
  getNotificationCenterState,
  getSelectedClientProject,
} from "@/api/queries";
import { AdminDashboardLayout } from "@/components/layouts/admin-dashboard-layout";
import { ClientPortalLayout } from "@/components/layouts/client-portal-layout";
import { DashboardTheme } from "@/components/theme/dashboard-theme";
import { requireRole } from "@/routes/session";
import {
  Outlet,
  useLoaderData,
  useLocation,
  useNavigation,
  type LoaderFunctionArgs,
} from "react-router";
import AdminLoading from "@/pages/admin/loading";
import AnalyticsLoading from "@/pages/admin/analytics/loading";
import ClientLoading from "@/pages/client/loading";

export async function ownerLoader({ request }: LoaderFunctionArgs) {
  const profile = await requireRole("owner", request.url);
  const [quickActionProjects, notificationCenterState] = await Promise.all([
    getAdminQuickActionProjects(request.signal),
    getNotificationCenterState({ limit: 8 }, request.signal),
  ]);
  return { profile, quickActionProjects, notificationCenterState };
}
export function OwnerLayout() {
  const data = useLoaderData<typeof ownerLoader>();
  const navigation = useNavigation();
  const location = useLocation();
  const changingPage =
    navigation.state === "loading" &&
    navigation.location?.pathname !== location.pathname;
  return (
    <DashboardTheme>
      <AdminDashboardLayout {...data} notificationsHref="/admin/notifications">
        {changingPage ? (
          navigation.location?.pathname === "/admin/analytics" ? (
            <AnalyticsLoading />
          ) : (
            <AdminLoading />
          )
        ) : (
          <Outlet />
        )}
      </AdminDashboardLayout>
    </DashboardTheme>
  );
}
export async function clientLoader({ request }: LoaderFunctionArgs) {
  const profile = await requireRole("client", request.url);
  const [selection, notificationCenterState] = await Promise.all([
    getSelectedClientProject(null, request.signal),
    getNotificationCenterState({ limit: 8 }, request.signal),
  ]);
  return { profile, projects: selection.projects, notificationCenterState };
}
export function ClientLayout() {
  const data = useLoaderData<typeof clientLoader>();
  const navigation = useNavigation();
  const location = useLocation();
  const changingPage =
    navigation.state === "loading" &&
    navigation.location?.pathname !== location.pathname;
  return (
    <DashboardTheme>
      <ClientPortalLayout {...data} notificationsHref="/client/notifications">
        {changingPage ? <ClientLoading /> : <Outlet />}
      </ClientPortalLayout>
    </DashboardTheme>
  );
}
