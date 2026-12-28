import {
  getClientPortalDashboardState,
  getClientProject,
  getSelectedClientProject,
} from "./queries";
export async function prefetchClientRoute(href: string) {
  const url = new URL(href, window.location.origin);
  if (url.origin !== window.location.origin) return;
  try {
    if (url.pathname === "/client/overview") {
      await getClientPortalDashboardState();
      return;
    }
    const section = url.pathname.split("/")[2];
    if (
      !["project", "files", "feedback", "payments", "approvals"].includes(
        section,
      )
    )
      return;
    const selection = await getSelectedClientProject(
      url.searchParams.get("projectId"),
    );
    if (selection.selectedProjectId)
      await getClientProject(selection.selectedProjectId, section);
  } catch {
    /* Navigation renders request errors; speculative fetches stay silent. */
  }
}
