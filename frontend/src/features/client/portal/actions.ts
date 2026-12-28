import { mutate } from "@/api/mutations";
import type {
  ClientApprovalResponseValues,
  ClientFeedbackValues,
} from "@/features/client/portal/portal-validation";
export type ClientPortalActionResult = {
  success: boolean;
  message: string;
};

export async function sendClientFeedbackAction(
  projectId: string,
  values: ClientFeedbackValues,
): Promise<ClientPortalActionResult> {
  return mutate(
    `/client/projects/${encodeURIComponent(projectId)}/feedback`,
    "POST",
    values,
  );
}

export async function approveMilestoneAction(
  projectId: string,
  approvalId: string,
  values: ClientApprovalResponseValues,
): Promise<ClientPortalActionResult> {
  return mutate(
    `/client/projects/${encodeURIComponent(projectId)}/approvals/${encodeURIComponent(approvalId)}/response`,
    "POST",
    { ...values, status: "approved" },
  );
}

export async function requestChangesAction(
  projectId: string,
  approvalId: string,
  values: ClientApprovalResponseValues,
): Promise<ClientPortalActionResult> {
  return mutate(
    `/client/projects/${encodeURIComponent(projectId)}/approvals/${encodeURIComponent(approvalId)}/response`,
    "POST",
    { ...values, status: "changes_requested" },
  );
}
