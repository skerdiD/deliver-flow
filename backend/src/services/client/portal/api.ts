import * as Sentry from "@sentry/node";
import { and, eq, isNull } from "drizzle-orm";
import { approvals } from "../../../../../src/db/schema.js";
import type { ClientPortalProject } from "../../../../../shared/src/domain/features/client/portal/types.js";
import { getDatabase } from "../../../lib/service-context.js";
import { AppError } from "../../../lib/app-error.js";
import { mutationResult } from "../../../lib/mutation-result.js";
import { requireRole } from "../../auth/identity.js";
import * as data from "./portal-data.js";
import * as mutations from "./mutations.js";

export async function getProject(
  projectId: string,
  view: "detail" | "files" | "feedback" | "payments" | "approvals",
) {
  const loaders = {
    detail: data.getClientPortalProjectById,
    files: data.getClientPortalProjectFilesById,
    feedback: data.getClientPortalProjectFeedbackById,
    payments: data.getClientPortalProjectPaymentsById,
    approvals: data.getClientPortalProjectApprovalsById,
  };
  const project = await loaders[view](projectId);
  if (!project) throw new AppError(404, "NOT_FOUND", "Project not found.");
  const recorders: Partial<
    Record<typeof view, (project: ClientPortalProject) => Promise<void>>
  > = {
    detail: data.recordClientProjectDetailViews,
    files: data.recordClientProjectFileViews,
    payments: data.recordClientProjectPaymentViews,
  };
  try {
    await recorders[view]?.(project);
  } catch (error) {
    Sentry.captureException(error, { tags: { feature: "client-view" } });
  }
  return project;
}
export async function sendFeedback(
  projectId: string,
  input: { message: string },
) {
  if (!(await data.requireClientProjectAccess(projectId)))
    throw new AppError(
      404,
      "NOT_FOUND",
      "You do not have access to this project.",
    );
  return mutationResult(
    await mutations.sendClientFeedbackAction(projectId, input),
  );
}
export async function respondApproval(input: {
  projectId: string;
  approvalId: string;
  status: "approved" | "changes_requested";
  responseNote?: string;
}) {
  const profile = await requireRole("client");
  if (!(await data.requireClientProjectAccess(input.projectId)))
    throw new AppError(404, "NOT_FOUND", "Project not found.");
  const [approval] = await getDatabase()
    .select({ status: approvals.status })
    .from(approvals)
    .where(
      and(
        eq(approvals.id, input.approvalId),
        eq(approvals.projectId, input.projectId),
        eq(approvals.workspaceId, profile.workspace_id),
        isNull(approvals.deletedAt),
      ),
    )
    .limit(1);
  if (!approval) throw new AppError(404, "NOT_FOUND", "Approval not found.");
  if (approval.status !== "pending")
    throw new AppError(
      409,
      "APPROVAL_ALREADY_ANSWERED",
      "This approval has already been answered.",
    );
  return mutationResult(
    await (input.status === "approved"
      ? mutations.approveMilestoneAction(
          input.projectId,
          input.approvalId,
          input,
        )
      : mutations.requestChangesAction(
          input.projectId,
          input.approvalId,
          input,
        )),
  );
}
