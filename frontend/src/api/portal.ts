import * as r from "@deliverflow/shared/schemas/responses";
import { read } from "./query";
export const getClientPortalDashboardState = (signal?: AbortSignal) =>
  read("/client/overview", r.ClientPortalStateSchema, signal);
export const getSelectedClientProject = (
  projectId: string | null,
  signal?: AbortSignal,
) =>
  read(
    `/client/projects${projectId ? `?projectId=${encodeURIComponent(projectId)}` : ""}`,
    r.ClientProjectSelectionSchema,
    signal,
  );
export const getClientProject = (
  id: string,
  view: string,
  signal?: AbortSignal,
) =>
  read(
    `/client/projects/${encodeURIComponent(id)}${view === "project" ? "" : `/${view}`}`,
    r.ClientPortalProjectSchema,
    signal,
  );
