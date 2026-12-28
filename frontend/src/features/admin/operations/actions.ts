import { mutate } from "@/api/mutations";

export type AdminOperationActionResult = {
  didMutate?: boolean;
  success: boolean;
  message: string;
};

export async function updateWorkspaceNameAction(input: {
  name: string;
}): Promise<AdminOperationActionResult> {
  return mutate(`/admin/settings/workspace`, "PATCH", input);
}

export async function markAdminTaskCompleteAction(input: {
  taskId: string;
  projectId: string;
}): Promise<AdminOperationActionResult> {
  return mutate(
    `/admin/projects/${encodeURIComponent(input.projectId)}/tasks/${encodeURIComponent(input.taskId)}/complete`,
    "POST",
    input,
  );
}

export async function deleteTaskAction(input: {
  taskId: string;
}): Promise<AdminOperationActionResult> {
  return mutate(
    `/admin/tasks/${encodeURIComponent(input.taskId)}`,
    "DELETE",
    input,
  );
}

export async function updateTaskAction(input: {
  taskId: string;
  title: string;
  description: string;
  dueDate: string;
}): Promise<AdminOperationActionResult> {
  return mutate(
    `/admin/tasks/${encodeURIComponent(input.taskId)}`,
    "PATCH",
    input,
  );
}

export async function deleteFileAction(input: {
  fileId: string;
}): Promise<AdminOperationActionResult> {
  return mutate(
    `/admin/files/${encodeURIComponent(input.fileId)}`,
    "DELETE",
    input,
  );
}

export async function replaceFileAction(
  formData: FormData,
): Promise<AdminOperationActionResult> {
  return mutate(
    `/admin/files/${encodeURIComponent(String(formData.get("fileId") ?? ""))}/content`,
    "PUT",
    formData,
  );
}

export async function renameFileAction(input: {
  fileId: string;
  fileName: string;
}): Promise<AdminOperationActionResult> {
  return mutate(
    `/admin/files/${encodeURIComponent(input.fileId)}`,
    "PATCH",
    input,
  );
}

export async function voidPaymentAction(input: {
  paymentId: string;
  reason?: string;
}): Promise<AdminOperationActionResult> {
  return mutate(
    `/admin/payments/${encodeURIComponent(input.paymentId)}/void`,
    "POST",
    input,
  );
}

export async function deletePaymentAction(input: {
  paymentId: string;
}): Promise<AdminOperationActionResult> {
  return mutate(
    `/admin/payments/${encodeURIComponent(input.paymentId)}`,
    "DELETE",
    input,
  );
}

export async function updateAdminFeedbackStatusAction(input: {
  feedbackId: string;
  status: "reviewed" | "resolved";
}): Promise<AdminOperationActionResult> {
  return mutate(
    `/admin/feedback/${encodeURIComponent(input.feedbackId)}/status`,
    "PATCH",
    input,
  );
}

export async function respondToFeedbackAction(input: {
  feedbackId: string;
  adminResponse: string;
}): Promise<AdminOperationActionResult> {
  return mutate(
    `/admin/feedback/${encodeURIComponent(input.feedbackId)}/response`,
    "POST",
    input,
  );
}

export async function archiveFeedbackAction(input: {
  feedbackId: string;
}): Promise<AdminOperationActionResult> {
  return mutate(
    `/admin/feedback/${encodeURIComponent(input.feedbackId)}/archive`,
    "POST",
    input,
  );
}

export async function resolveFeedbackAction(input: {
  feedbackId: string;
}): Promise<AdminOperationActionResult> {
  return mutate(
    `/admin/feedback/${encodeURIComponent(input.feedbackId)}/status`,
    "PATCH",
    { ...input, status: "resolved" },
  );
}

export async function deleteFeedbackAction(input: {
  feedbackId: string;
}): Promise<AdminOperationActionResult> {
  return mutate(
    `/admin/feedback/${encodeURIComponent(input.feedbackId)}`,
    "DELETE",
    input,
  );
}

export async function cancelApprovalAction(input: {
  approvalId: string;
  reason?: string;
}): Promise<AdminOperationActionResult> {
  return mutate(
    `/admin/approvals/${encodeURIComponent(input.approvalId)}/cancel`,
    "POST",
    input,
  );
}

export async function updateApprovalStatusAction(input: {
  approvalId: string;
  status: "approved" | "changes_requested";
}): Promise<AdminOperationActionResult> {
  return mutate(
    `/admin/approvals/${encodeURIComponent(input.approvalId)}/status`,
    "PATCH",
    input,
  );
}

export async function approveApprovalAction(input: {
  approvalId: string;
}): Promise<AdminOperationActionResult> {
  return mutate(
    `/admin/approvals/${encodeURIComponent(input.approvalId)}/status`,
    "PATCH",
    { ...input, status: "approved" },
  );
}

export async function rejectApprovalAction(input: {
  approvalId: string;
}): Promise<AdminOperationActionResult> {
  return mutate(
    `/admin/approvals/${encodeURIComponent(input.approvalId)}/status`,
    "PATCH",
    { ...input, status: "changes_requested" },
  );
}

export async function deleteApprovalAction(input: {
  approvalId: string;
}): Promise<AdminOperationActionResult> {
  return mutate(
    `/admin/approvals/${encodeURIComponent(input.approvalId)}`,
    "DELETE",
    input,
  );
}
