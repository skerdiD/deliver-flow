import { z } from "zod";
import * as r from "../../../shared/src/schemas/responses.js";
import { getAnalyticsRange } from "../services/admin/analytics/analytics-calculations.js";
import type { Request, Response } from "express";
import * as clientData from "../services/admin/clients/clients-data.js";
import * as invites from "../services/admin/clients/invite-data.js";
import * as projectData from "../services/admin/projects/projects-data.js";
import * as operations from "../services/admin/operations/admin-operations-data.js";
import { getAdminDashboardData } from "../services/admin/dashboard/admin-dashboard-data.js";
import { getAnalyticsPageData } from "../services/admin/analytics/analytics-data.js";
import { getAdminNotes } from "../services/admin/notes/notes-data.js";
import { readInput, storedId } from "../validation/input.js";
import { AppError } from "../lib/app-error.js";
import * as s from "../validation/admin-reads.js";
function required<T>(result: T | null): T {
  if (result === null) throw new AppError(404, "NOT_FOUND", "Not found.");
  return result;
}
export async function clients(_request: Request, response: Response) {
  response.json(
    r.AdminClientSchema.array().parse(await clientData.getAdminClients()),
  );
}
export async function client(_request: Request, response: Response) {
  const d = readInput(response, s.clientSchema);
  response.json(
    r.AdminClientSchema.parse(
      await required(await clientData.getAdminClientById(storedId(d.clientId))),
    ),
  );
}
export async function invitations(_request: Request, response: Response) {
  response.json(
    r.AdminClientInviteSchema.array().parse(
      await invites.getAdminClientInvites(),
    ),
  );
}
export async function projects(_request: Request, response: Response) {
  response.json(
    r.AdminProjectSchema.array().parse(await projectData.getAdminProjects()),
  );
}
export async function projectClientOptions(
  _request: Request,
  response: Response,
) {
  response.json(
    z
      .array(
        z.object({
          id: z.string(),
          name: z.string(),
          company: z.string(),
          email: z.string(),
        }),
      )
      .parse(await projectData.getProjectClientOptions()),
  );
}
export async function quickProjects(_request: Request, response: Response) {
  response.json(
    z
      .array(
        z.object({
          id: z.string(),
          name: z.string(),
          clientCompany: z.string(),
          milestones: z.array(z.object({ id: z.string(), title: z.string() })),
        }),
      )
      .parse(await projectData.getAdminQuickActionProjects()),
  );
}
export async function project(_request: Request, response: Response) {
  const d = readInput(response, s.projectSchema);
  response.json(
    r.AdminProjectSchema.parse(
      await required(
        await projectData.getAdminProjectById(storedId(d.projectId)),
      ),
    ),
  );
}
export async function dashboard(_request: Request, response: Response) {
  response.json(
    r.AdminDashboardDataSchema.parse(await getAdminDashboardData()),
  );
}
export async function analytics(_request: Request, response: Response) {
  const d = readInput(response, s.analyticsSchema);
  response.json(
    r.AnalyticsPageDataSchema.parse(
      await getAnalyticsPageData(getAnalyticsRange(d.range)),
    ),
  );
}
export async function notes(_request: Request, response: Response) {
  response.json(r.AdminNoteRecordSchema.array().parse(await getAdminNotes()));
}
export async function milestones(_request: Request, response: Response) {
  response.json(
    r.AdminMilestonesPageDataSchema.parse(
      await operations.getAdminMilestonesPageData(),
    ),
  );
}
export async function tasks(_request: Request, response: Response) {
  response.json(
    r.AdminTasksPageDataSchema.parse(await operations.getAdminTasksPageData()),
  );
}
export async function feedback(_request: Request, response: Response) {
  response.json(
    r.AdminFeedbackPageDataSchema.parse(
      await operations.getAdminFeedbackPageData(),
    ),
  );
}
export async function payments(_request: Request, response: Response) {
  response.json(
    r.AdminPaymentsPageDataSchema.parse(
      await operations.getAdminPaymentsPageData(),
    ),
  );
}
export async function files(_request: Request, response: Response) {
  response.json(
    r.AdminFilesPageDataSchema.parse(await operations.getAdminFilesPageData()),
  );
}
export async function approvals(_request: Request, response: Response) {
  response.json(
    r.AdminApprovalsPageDataSchema.parse(
      await operations.getAdminApprovalsPageData(),
    ),
  );
}
export async function settings(_request: Request, response: Response) {
  response.json(
    r.AdminSettingsDataSchema.parse(await operations.getAdminSettingsData()),
  );
}
export async function workspaceSettings(_request: Request, response: Response) {
  response.json(
    r.AdminWorkspaceSettingsDataSchema.parse(
      await operations.getAdminWorkspaceSettingsData(),
    ),
  );
}
export async function teamSettings(_request: Request, response: Response) {
  response.json(
    r.AdminTeamSettingsDataSchema.parse(
      await operations.getAdminTeamSettingsData(),
    ),
  );
}
