import { z } from "zod";
import * as r from "@deliverflow/shared/schemas/responses";
import { read } from "./query";
export const getAdminClients = (signal?: AbortSignal) =>
  read("/admin/clients", r.AdminClientSchema.array(), signal);
export const getAdminClientById = (
  id: string | undefined,
  signal?: AbortSignal,
) =>
  read(
    `/admin/clients/${encodeURIComponent(id ?? "")}`,
    r.AdminClientSchema,
    signal,
  );
export const getAdminClientInvites = (signal?: AbortSignal) =>
  read("/admin/invitations", r.AdminClientInviteSchema.array(), signal);
export const getAdminProjects = (signal?: AbortSignal) =>
  read("/admin/projects", r.AdminProjectSchema.array(), signal);
export const getAdminProjectById = (
  id: string | undefined,
  signal?: AbortSignal,
) =>
  read(
    `/admin/projects/${encodeURIComponent(id ?? "")}`,
    r.AdminProjectSchema,
    signal,
  );
export const getProjectClientOptions = (signal?: AbortSignal) =>
  read(
    "/admin/projects/client-options",
    z.array(
      z.object({
        id: z.string(),
        name: z.string(),
        company: z.string(),
        email: z.string(),
      }),
    ),
    signal,
  );
export const getAdminQuickActionProjects = (signal?: AbortSignal) =>
  read(
    "/admin/projects/quick-actions",
    z.array(
      z.object({
        id: z.string(),
        name: z.string(),
        clientCompany: z.string(),
        milestones: z.array(z.object({ id: z.string(), title: z.string() })),
      }),
    ),
    signal,
  );
export const getAdminDashboardData = (signal?: AbortSignal) =>
  read("/admin/dashboard", r.AdminDashboardDataSchema, signal);
export const getAnalyticsPageData = (range: string, signal?: AbortSignal) =>
  read(
    `/admin/analytics?range=${encodeURIComponent(range)}`,
    r.AnalyticsPageDataSchema,
    signal,
  );
export const getAdminNotes = (signal?: AbortSignal) =>
  read("/admin/notes", r.AdminNoteRecordSchema.array(), signal);
export const getAdminMilestonesPageData = (signal?: AbortSignal) =>
  read("/admin/milestones", r.AdminMilestonesPageDataSchema, signal);
export const getAdminTasksPageData = (signal?: AbortSignal) =>
  read("/admin/tasks", r.AdminTasksPageDataSchema, signal);
export const getAdminFilesPageData = (signal?: AbortSignal) =>
  read("/admin/files", r.AdminFilesPageDataSchema, signal);
export const getAdminFeedbackPageData = (signal?: AbortSignal) =>
  read("/admin/feedback", r.AdminFeedbackPageDataSchema, signal);
export const getAdminPaymentsPageData = (signal?: AbortSignal) =>
  read("/admin/payments", r.AdminPaymentsPageDataSchema, signal);
export const getAdminApprovalsPageData = (signal?: AbortSignal) =>
  read("/admin/approvals", r.AdminApprovalsPageDataSchema, signal);
export const getAdminSettingsData = (signal?: AbortSignal) =>
  read("/admin/settings", r.AdminSettingsDataSchema, signal);
export const getAdminWorkspaceSettingsData = (signal?: AbortSignal) =>
  read("/admin/settings/workspace", r.AdminWorkspaceSettingsDataSchema, signal);
export const getAdminTeamSettingsData = (signal?: AbortSignal) =>
  read("/admin/settings/team", r.AdminTeamSettingsDataSchema, signal);
