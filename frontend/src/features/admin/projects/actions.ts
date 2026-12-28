import { mutate } from "@/api/mutations";
import type {
  MilestoneFormValues,
  ProgressFormValues,
  ProjectFormValues,
  TaskFormValues,
  UpdateFormValues,
} from "@/features/admin/projects/project-validation";
import type { AdminProjectFile } from "@/features/admin/projects/types";
export type ProjectActionResult = {
  success: boolean;
  message: string;
  projectId?: string;
  uploadedFile?: AdminProjectFile;
};
export type ProjectApprovalRequestValues = {
  title: string;
  description: string;
  milestoneId?: string;
};
export type ProjectPaymentValues = {
  amountDollars: number;
  status: "unpaid" | "partial" | "paid" | "overdue" | "void";
  dueDate?: string;
  notes?: string;
};

export async function createProjectAction(
  values: ProjectFormValues,
): Promise<ProjectActionResult> {
  return mutate(`/admin/projects`, "POST", values);
}

export async function updateProjectAction(
  id: string,
  values: ProjectFormValues,
): Promise<ProjectActionResult> {
  return mutate(`/admin/projects/${encodeURIComponent(id)}`, "PATCH", values);
}

export async function archiveProjectAction(
  id: string,
): Promise<ProjectActionResult> {
  return mutate(
    `/admin/projects/${encodeURIComponent(id)}/archive`,
    "POST",
    {},
  );
}

export async function deleteProjectAction(
  id: string,
): Promise<ProjectActionResult> {
  return mutate(`/admin/projects/${encodeURIComponent(id)}`, "DELETE", {});
}

export async function updateProjectProgressAction(
  id: string,
  values: ProgressFormValues,
): Promise<ProjectActionResult> {
  return mutate(
    `/admin/projects/${encodeURIComponent(id)}/progress`,
    "PATCH",
    values,
  );
}

export async function addTaskAction(
  projectId: string,
  values: TaskFormValues,
): Promise<ProjectActionResult> {
  return mutate(
    `/admin/projects/${encodeURIComponent(projectId)}/tasks`,
    "POST",
    values,
  );
}

export async function markTaskCompleteAction(
  projectId: string,
  taskId: string,
): Promise<ProjectActionResult> {
  return mutate(
    `/admin/projects/${encodeURIComponent(projectId)}/tasks/${encodeURIComponent(taskId)}/complete`,
    "POST",
    {},
  );
}

export async function addMilestoneAction(
  projectId: string,
  values: MilestoneFormValues,
): Promise<ProjectActionResult> {
  return mutate(
    `/admin/projects/${encodeURIComponent(projectId)}/milestones`,
    "POST",
    values,
  );
}

export async function markMilestoneCompleteAction(
  projectId: string,
  milestoneId: string,
): Promise<ProjectActionResult> {
  return mutate(
    `/admin/projects/${encodeURIComponent(projectId)}/milestones/${encodeURIComponent(milestoneId)}/complete`,
    "POST",
    {},
  );
}

export async function addUpdateAction(
  projectId: string,
  values: UpdateFormValues,
): Promise<ProjectActionResult> {
  return mutate(
    `/admin/projects/${encodeURIComponent(projectId)}/updates`,
    "POST",
    values,
  );
}

export async function requestProjectApprovalAction(
  projectId: string,
  values: ProjectApprovalRequestValues,
): Promise<ProjectActionResult> {
  return mutate(
    `/admin/projects/${encodeURIComponent(projectId)}/approvals`,
    "POST",
    values,
  );
}

export async function addProjectPaymentAction(
  projectId: string,
  values: ProjectPaymentValues,
): Promise<ProjectActionResult> {
  return mutate(
    `/admin/projects/${encodeURIComponent(projectId)}/payments`,
    "POST",
    values,
  );
}

export async function updateProjectPaymentStatusAction(input: {
  projectId: string;
  paymentId: string;
  status: "unpaid" | "partial" | "paid" | "overdue" | "void";
}): Promise<ProjectActionResult> {
  return mutate(
    `/admin/projects/${encodeURIComponent(input.projectId)}/payments/${encodeURIComponent(input.paymentId)}/status`,
    "PATCH",
    input,
  );
}

export async function uploadProjectFileAction(
  _previousState: ProjectActionResult,
  formData: FormData,
): Promise<ProjectActionResult> {
  return mutate(
    `/admin/projects/${encodeURIComponent(String(formData.get("projectId") ?? ""))}/files`,
    "POST",
    formData,
  );
}
