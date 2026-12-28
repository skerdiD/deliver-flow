import {
  uuidSchema,
  approvalRequestSchema,
  paymentRecordSchema,
  paymentStatusSchema,
  projectFileCategorySchema,
} from "../../../../../shared/src/schemas/project-operations.js";

import * as Sentry from "@sentry/node";
import { AppError } from "../../../lib/app-error.js";

import { and, eq, isNull, ne } from "drizzle-orm";

import { getDatabase } from "../../../lib/service-context.js";
import {
  approvals,
  milestones,
  payments,
  projectFiles,
  projects,
} from "../../../../../src/db/schema.js";
import {
  addProjectMilestone,
  addProjectTask,
  addProjectUpdate,
  archiveAdminProject,
  createAdminProject,
  deleteAdminProject,
  markProjectMilestoneComplete,
  markProjectTaskComplete,
  updateAdminProject,
  updateProjectProgress,
} from "./projects-data.js";
import {
  milestoneFormSchema,
  progressFormSchema,
  projectIdActionSchema,
  projectFormSchema,
  projectItemActionSchema,
  taskFormSchema,
  updateFormSchema,
  type MilestoneFormValues,
  type ProgressFormValues,
  type ProjectFormValues,
  type TaskFormValues,
  type UpdateFormValues,
} from "../../../../../shared/src/domain/features/admin/projects/project-validation.js";
import {
  getClientApprovalNotificationUrl,
  getClientUpdateNotificationUrl,
} from "../../notifications/notification-links.js";
import {
  createNotificationsForRecipients,
  getAssignedClientRecipientProfileIds,
} from "../../notifications/notification-service.js";
import {
  buildProjectFileStoragePath,
  formatProjectFileSize,
  PROJECT_FILES_BUCKET,
  validateProjectFileSelection,
} from "../../../../../shared/src/domain/features/projects/file-security.js";
import {
  createProjectFileChecksum,
  getProjectFileSecurityConfig,
} from "../../projects/file-security.server.js";
import {
  queueProjectFileCleanupJob,
  releaseWorkspaceStorageBytes,
  removeProjectFileStorageObject,
  reserveWorkspaceStorageBytes,
  notifyProjectFileAvailable,
} from "../../projects/project-files.server.js";
import { logProjectActivity } from "../../projects/activity.js";
import type { AdminProjectFile } from "../../../../../shared/src/domain/features/admin/projects/types.js";
import { isDemoWorkspaceId } from "../../../lib/demo.js";
import { createSupabaseAdminClient } from "../../../lib/supabase.js";
import {
  requireAdminWorkspace,
  requireOwnerRole,
} from "../../auth/identity.js";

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

async function getMutableProject(projectId: string) {
  const { workspaceId } = await requireAdminWorkspace();

  const [project] = await getDatabase()
    .select({ id: projects.id, workspaceId: projects.workspaceId })
    .from(projects)
    .where(
      and(
        eq(projects.id, projectId),
        eq(projects.workspaceId, workspaceId),
        ne(projects.status, "archived"),
        isNull(projects.archivedAt),
        isNull(projects.deletedAt),
      ),
    )
    .limit(1);

  return project ?? null;
}

function getActionErrorMessage(error: unknown, fallback: string) {
  if (error instanceof Error && error.message === "Client not found.") {
    return error.message;
  }

  return fallback;
}

function getActorName(profile: { full_name: string | null; email: string }) {
  return profile.full_name?.trim() || profile.email;
}

export async function createProjectAction(
  values: ProjectFormValues,
): Promise<ProjectActionResult> {
  const adminProfile = await requireOwnerRole();

  const parsed = projectFormSchema.safeParse(values);

  if (!parsed.success) {
    return {
      success: false,
      message: "Please check the project form fields.",
    };
  }

  try {
    const project = await createAdminProject(parsed.data);

    await logProjectActivity({
      projectId: project.id,
      actorId: adminProfile.id,
      actorName: getActorName(adminProfile),
      actorRole: "owner",
      type: "project_created",
      message: "Project created.",
      metadata: {
        projectName: project.name,
        clientName: project.client.name,
        clientCompany: project.client.company,
      },
    });

    return {
      success: true,
      message: "Project created.",
      projectId: project.id,
    };
  } catch (error) {
    return {
      success: false,
      message: getActionErrorMessage(error, "Project could not be created."),
    };
  }
}

export async function updateProjectAction(
  id: string,
  values: ProjectFormValues,
): Promise<ProjectActionResult> {
  await requireOwnerRole();

  const idParsed = projectIdActionSchema.safeParse({ projectId: id });
  if (!idParsed.success) {
    return {
      success: false,
      message: "Project id is invalid.",
    };
  }

  const parsed = projectFormSchema.safeParse(values);

  if (!parsed.success) {
    return {
      success: false,
      message: "Please check the project form fields.",
    };
  }

  try {
    const project = await updateAdminProject(
      idParsed.data.projectId,
      parsed.data,
    );

    if (!project) {
      return {
        success: false,
        message: "Project not found.",
      };
    }

    return {
      success: true,
      message: "Project saved.",
      projectId: project.id,
    };
  } catch (error) {
    return {
      success: false,
      message: getActionErrorMessage(error, "Project could not be saved."),
    };
  }
}

export async function archiveProjectAction(
  id: string,
): Promise<ProjectActionResult> {
  const { profile: adminProfile, workspaceId } = await requireAdminWorkspace();

  if (isDemoWorkspaceId(workspaceId)) {
    return {
      success: false,
      message:
        "Demo workspace data is protected and can be reset from the seed.",
    };
  }

  const idParsed = projectIdActionSchema.safeParse({ projectId: id });
  if (!idParsed.success) {
    return {
      success: false,
      message: "Project id is invalid.",
    };
  }

  const project = await archiveAdminProject(idParsed.data.projectId);

  if (!project) {
    return {
      success: false,
      message: "Project not found.",
    };
  }

  await logProjectActivity({
    projectId: idParsed.data.projectId,
    actorId: adminProfile.id,
    actorName: getActorName(adminProfile),
    actorRole: "owner",
    type: "project_archived",
    message: "Project archived.",
    metadata: {
      projectName: project.name,
    },
  });

  return {
    success: true,
    message: "Project archived.",
    projectId: project.id,
  };
}

export async function deleteProjectAction(
  id: string,
): Promise<ProjectActionResult> {
  const { profile: adminProfile, workspaceId } = await requireAdminWorkspace();

  if (isDemoWorkspaceId(workspaceId)) {
    return {
      success: false,
      message:
        "Demo workspace data is protected and can be reset from the seed.",
    };
  }

  const idParsed = projectIdActionSchema.safeParse({ projectId: id });
  if (!idParsed.success) {
    return {
      success: false,
      message: "Project id is invalid.",
    };
  }

  const project = await deleteAdminProject(idParsed.data.projectId);

  if (!project) {
    return {
      success: false,
      message: "Project not found.",
    };
  }

  await logProjectActivity({
    projectId: idParsed.data.projectId,
    actorId: adminProfile.id,
    actorName: getActorName(adminProfile),
    actorRole: "owner",
    type: "project_deleted",
    message: "Project deleted.",
    metadata: {
      projectName: project.name,
    },
  });

  return {
    success: true,
    message: "Project deleted.",
    projectId: project.id,
  };
}

export async function updateProjectProgressAction(
  id: string,
  values: ProgressFormValues,
): Promise<ProjectActionResult> {
  const adminProfile = await requireOwnerRole();

  const idParsed = projectIdActionSchema.safeParse({ projectId: id });
  if (!idParsed.success) {
    return {
      success: false,
      message: "Project id is invalid.",
    };
  }

  const parsed = progressFormSchema.safeParse(values);

  if (!parsed.success) {
    return {
      success: false,
      message: "Progress must be between 0 and 100.",
    };
  }

  const project = await updateProjectProgress(
    idParsed.data.projectId,
    parsed.data,
  );

  if (!project) {
    return {
      success: false,
      message: "Project not found.",
    };
  }

  await logProjectActivity({
    projectId: idParsed.data.projectId,
    actorId: adminProfile.id,
    actorName: getActorName(adminProfile),
    actorRole: "owner",
    type: "project_progress_updated",
    message: `Project progress updated to ${parsed.data.progress}%.`,
    metadata: {
      progress: parsed.data.progress,
      status: parsed.data.status,
    },
  });

  return {
    success: true,
    message: "Project progress updated.",
    projectId: idParsed.data.projectId,
  };
}

export async function addTaskAction(
  projectId: string,
  values: TaskFormValues,
): Promise<ProjectActionResult> {
  await requireOwnerRole();

  const idParsed = projectIdActionSchema.safeParse({ projectId });
  if (!idParsed.success) {
    return {
      success: false,
      message: "Project id is invalid.",
    };
  }

  const parsed = taskFormSchema.safeParse(values);

  if (!parsed.success) {
    return {
      success: false,
      message: "Please add a task title, description, and due date.",
    };
  }

  const project = await addProjectTask(idParsed.data.projectId, parsed.data);

  if (!project) {
    return {
      success: false,
      message: "Project not found.",
    };
  }

  return {
    success: true,
    message: "Task added.",
    projectId: idParsed.data.projectId,
  };
}

export async function markTaskCompleteAction(
  projectId: string,
  taskId: string,
): Promise<ProjectActionResult> {
  await requireOwnerRole();

  const parsed = projectItemActionSchema.safeParse({
    projectId,
    itemId: taskId,
  });

  if (!parsed.success) {
    return {
      success: false,
      message: "Task id is invalid.",
    };
  }

  await markProjectTaskComplete(parsed.data.projectId, parsed.data.itemId);

  return {
    success: true,
    message: "Task completed.",
    projectId: parsed.data.projectId,
  };
}

export async function addMilestoneAction(
  projectId: string,
  values: MilestoneFormValues,
): Promise<ProjectActionResult> {
  const adminProfile = await requireOwnerRole();

  const idParsed = projectIdActionSchema.safeParse({ projectId });
  if (!idParsed.success) {
    return {
      success: false,
      message: "Project id is invalid.",
    };
  }

  const parsed = milestoneFormSchema.safeParse(values);

  if (!parsed.success) {
    return {
      success: false,
      message: "Please add a milestone title, description, and due date.",
    };
  }

  const project = await addProjectMilestone(
    idParsed.data.projectId,
    parsed.data,
  );

  if (!project) {
    return {
      success: false,
      message: "Project not found.",
    };
  }

  await logProjectActivity({
    projectId: idParsed.data.projectId,
    actorId: adminProfile.id,
    actorName: getActorName(adminProfile),
    actorRole: "owner",
    type: "milestone_added",
    message: `Milestone added: ${parsed.data.title}.`,
    metadata: {
      milestoneTitle: parsed.data.title,
    },
  });

  return {
    success: true,
    message: "Milestone added.",
    projectId: idParsed.data.projectId,
  };
}

export async function markMilestoneCompleteAction(
  projectId: string,
  milestoneId: string,
): Promise<ProjectActionResult> {
  const adminProfile = await requireOwnerRole();

  const parsed = projectItemActionSchema.safeParse({
    projectId,
    itemId: milestoneId,
  });

  if (!parsed.success) {
    return {
      success: false,
      message: "Milestone id is invalid.",
    };
  }

  const milestone = await markProjectMilestoneComplete(
    parsed.data.projectId,
    parsed.data.itemId,
  );

  if (!milestone) {
    return {
      success: false,
      message: "Milestone not found.",
    };
  }

  await logProjectActivity({
    projectId: parsed.data.projectId,
    actorId: adminProfile.id,
    actorName: getActorName(adminProfile),
    actorRole: "owner",
    type: "milestone_completed",
    message: `Milestone completed: ${milestone.title}.`,
    metadata: {
      milestoneId: milestone.id,
      milestoneTitle: milestone.title,
    },
  });

  return {
    success: true,
    message: "Milestone completed.",
    projectId: parsed.data.projectId,
  };
}

export async function addUpdateAction(
  projectId: string,
  values: UpdateFormValues,
): Promise<ProjectActionResult> {
  const adminProfile = await requireOwnerRole();

  const idParsed = projectIdActionSchema.safeParse({ projectId });
  if (!idParsed.success) {
    return {
      success: false,
      message: "Project id is invalid.",
    };
  }

  const parsed = updateFormSchema.safeParse(values);

  if (!parsed.success) {
    return {
      success: false,
      message: "Please add an update title and message.",
    };
  }

  const createdUpdate = await addProjectUpdate(
    idParsed.data.projectId,
    parsed.data,
  );

  if (!createdUpdate) {
    return {
      success: false,
      message: "Project not found.",
    };
  }

  await logProjectActivity({
    projectId: idParsed.data.projectId,
    actorId: adminProfile.id,
    actorName: getActorName(adminProfile),
    actorRole: "owner",
    type: "project_update_added",
    message: `Project update posted: ${parsed.data.title}.`,
    metadata: {
      updateTitle: parsed.data.title,
    },
  });

  if (createdUpdate.isVisibleToClient) {
    try {
      const recipientProfileIds = await getAssignedClientRecipientProfileIds(
        idParsed.data.projectId,
        adminProfile.workspace_id,
      );

      await createNotificationsForRecipients({
        workspaceId: adminProfile.workspace_id,
        recipientProfileIds,
        actorProfileId: adminProfile.id,
        projectId: idParsed.data.projectId,
        type: "project_update_created",
        title: "New project update",
        message: `A new project update is ready: ${createdUpdate.title}.`,
        entityType: "project_update",
        entityId: createdUpdate.id,
        actionUrl: getClientUpdateNotificationUrl(idParsed.data.projectId),
        skipActorRecipient: true,
      });
    } catch (error) {
      Sentry.captureException(error, {
        tags: {
          feature: "notifications",
          operation: "project-update-created",
        },
        extra: {
          projectId: idParsed.data.projectId,
          updateId: createdUpdate.id,
          workspaceId: adminProfile.workspace_id,
        },
      });
    }
  }

  return {
    success: true,
    message: "Project update added.",
    projectId: idParsed.data.projectId,
  };
}

export async function requestProjectApprovalAction(
  projectId: string,
  values: ProjectApprovalRequestValues,
): Promise<ProjectActionResult> {
  const { profile: adminProfile, workspaceId } = await requireAdminWorkspace();
  const projectIdParsed = uuidSchema.safeParse(projectId);

  if (!projectIdParsed.success) {
    return {
      success: false,
      message: "Project id is invalid.",
    };
  }

  const parsed = approvalRequestSchema.safeParse(values);

  if (!parsed.success) {
    return {
      success: false,
      message: "Please add an approval title and description.",
    };
  }

  const project = await getMutableProject(projectIdParsed.data);

  if (!project) {
    return {
      success: false,
      message: "Project not found.",
    };
  }

  if (parsed.data.milestoneId) {
    const [milestone] = await getDatabase()
      .select({ id: milestones.id })
      .from(milestones)
      .where(
        and(
          eq(milestones.id, parsed.data.milestoneId),
          eq(milestones.projectId, projectIdParsed.data),
          eq(milestones.workspaceId, workspaceId),
        ),
      )
      .limit(1);

    if (!milestone) {
      return {
        success: false,
        message: "Milestone not found.",
      };
    }
  }

  const createdApproval = await getDatabase().transaction(async (tx) => {
    // Serialize conflicting requests on their existing project row. No schema
    // changes or advisory lock keys are needed.
    const [lockedProject] = await tx
      .select({ id: projects.id })
      .from(projects)
      .where(
        and(
          eq(projects.id, projectIdParsed.data),
          eq(projects.workspaceId, workspaceId),
          ne(projects.status, "archived"),
          isNull(projects.archivedAt),
          isNull(projects.deletedAt),
        ),
      )
      .for("update");
    if (!lockedProject)
      throw new AppError(404, "NOT_FOUND", "Project not found.");
    const [pending] = await tx
      .select({ id: approvals.id })
      .from(approvals)
      .where(
        and(
          eq(approvals.projectId, projectIdParsed.data),
          eq(approvals.workspaceId, workspaceId),
          eq(approvals.status, "pending"),
          isNull(approvals.deletedAt),
          parsed.data.milestoneId
            ? eq(approvals.milestoneId, parsed.data.milestoneId)
            : and(
                isNull(approvals.milestoneId),
                eq(approvals.title, parsed.data.title),
              ),
        ),
      )
      .limit(1);
    if (pending)
      throw new AppError(
        409,
        "APPROVAL_PENDING",
        "An approval request is already pending for this work.",
      );
    const [approval] = await tx
      .insert(approvals)
      .values({
        workspaceId,
        projectId: projectIdParsed.data,
        milestoneId: parsed.data.milestoneId || null,
        title: parsed.data.title,
        description: parsed.data.description,
        status: "pending",
        requestedBy: adminProfile.id,
      })
      .returning({
        id: approvals.id,
        title: approvals.title,
      });

    if (parsed.data.milestoneId) {
      await tx
        .update(milestones)
        .set({
          status: "waiting_approval",
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(milestones.id, parsed.data.milestoneId),
            eq(milestones.projectId, projectIdParsed.data),
            eq(milestones.workspaceId, workspaceId),
          ),
        );
    }

    const recipientProfileIds = await getAssignedClientRecipientProfileIds(
      projectIdParsed.data,
      workspaceId,
      tx,
    );

    await createNotificationsForRecipients(
      {
        workspaceId,
        recipientProfileIds,
        actorProfileId: adminProfile.id,
        projectId: projectIdParsed.data,
        type: "approval_requested",
        title: "New approval request",
        message: `Review the approval request: ${approval.title}.`,
        entityType: "approval",
        entityId: approval.id,
        actionUrl: getClientApprovalNotificationUrl(projectIdParsed.data),
        skipActorRecipient: true,
      },
      tx,
    );

    return approval;
  });

  await logProjectActivity({
    projectId: projectIdParsed.data,
    actorId: adminProfile.id,
    actorName: getActorName(adminProfile),
    actorRole: "owner",
    type: "approval_requested",
    message: `Approval requested: ${createdApproval.title}.`,
    metadata: {
      approvalId: createdApproval.id,
      approvalTitle: createdApproval.title,
      milestoneId: parsed.data.milestoneId || null,
    },
  });

  return {
    success: true,
    message: "Approval requested.",
    projectId: projectIdParsed.data,
  };
}

export async function addProjectPaymentAction(
  projectId: string,
  values: ProjectPaymentValues,
): Promise<ProjectActionResult> {
  const { profile: adminProfile, workspaceId } = await requireAdminWorkspace();
  const projectIdParsed = uuidSchema.safeParse(projectId);

  if (!projectIdParsed.success) {
    return {
      success: false,
      message: "Project id is invalid.",
    };
  }

  const parsed = paymentRecordSchema.safeParse(values);

  if (!parsed.success) {
    return {
      success: false,
      message: "Please check the payment amount, status, and due date.",
    };
  }

  const project = await getMutableProject(projectIdParsed.data);

  if (!project) {
    return {
      success: false,
      message: "Project not found.",
    };
  }

  const amountCents = Math.round(parsed.data.amountDollars * 100);

  const [payment] = await getDatabase()
    .insert(payments)
    .values({
      workspaceId,
      projectId: projectIdParsed.data,
      amountCents,
      status: parsed.data.status,
      dueDate: parsed.data.dueDate || null,
      paidAt: parsed.data.status === "paid" ? new Date() : null,
      notes: parsed.data.notes?.trim() || null,
    })
    .returning({
      id: payments.id,
      status: payments.status,
    });

  await logProjectActivity({
    projectId: projectIdParsed.data,
    actorId: adminProfile.id,
    actorName: getActorName(adminProfile),
    actorRole: "owner",
    type: "payment_created",
    message: "Payment record created.",
    metadata: {
      paymentId: payment.id,
      status: payment.status,
      amountCents,
    },
  });

  return {
    success: true,
    message: "Payment record added.",
    projectId: projectIdParsed.data,
  };
}

export async function updateProjectPaymentStatusAction(input: {
  projectId: string;
  paymentId: string;
  status: "unpaid" | "partial" | "paid" | "overdue" | "void";
}): Promise<ProjectActionResult> {
  const { profile: adminProfile, workspaceId } = await requireAdminWorkspace();

  const parsed = paymentStatusSchema.safeParse(input);

  if (!parsed.success) {
    return {
      success: false,
      message: "Payment request is invalid.",
    };
  }

  const [paymentBeforeUpdate] = await getDatabase()
    .select({ status: payments.status })
    .from(payments)
    .innerJoin(projects, eq(payments.projectId, projects.id))
    .where(
      and(
        eq(payments.id, parsed.data.paymentId),
        eq(payments.projectId, parsed.data.projectId),
        eq(payments.workspaceId, workspaceId),
        eq(projects.workspaceId, workspaceId),
        ne(projects.status, "archived"),
        isNull(projects.archivedAt),
        isNull(projects.deletedAt),
        isNull(payments.deletedAt),
      ),
    )
    .limit(1);

  if (!paymentBeforeUpdate) {
    return {
      success: false,
      message: "Payment not found.",
    };
  }

  const [payment] = await getDatabase()
    .update(payments)
    .set({
      status: parsed.data.status,
      paidAt: parsed.data.status === "paid" ? new Date() : null,
      voidedAt: parsed.data.status === "void" ? new Date() : null,
      voidReason:
        parsed.data.status === "void" ? "Voided from status menu" : null,
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(payments.id, parsed.data.paymentId),
        eq(payments.projectId, parsed.data.projectId),
        eq(payments.workspaceId, workspaceId),
      ),
    )
    .returning({ id: payments.id });

  if (!payment) {
    return {
      success: false,
      message: "Payment not found.",
    };
  }

  await logProjectActivity({
    projectId: parsed.data.projectId,
    actorId: adminProfile.id,
    actorName: getActorName(adminProfile),
    actorRole: "owner",
    type: "payment_status_updated",
    message: `Payment status changed from ${
      paymentBeforeUpdate?.status ?? "unknown"
    } to ${parsed.data.status}.`,
    metadata: {
      paymentId: payment.id,
      previousStatus: paymentBeforeUpdate?.status ?? null,
      status: parsed.data.status,
    },
  });

  return {
    success: true,
    message: "Payment status updated.",
    projectId: parsed.data.projectId,
  };
}

export async function uploadProjectFileAction(
  _previousState: ProjectActionResult,
  formData: FormData,
): Promise<ProjectActionResult> {
  const { profile: adminProfile, workspaceId } = await requireAdminWorkspace();
  const securityConfig = getProjectFileSecurityConfig();
  const projectIdParsed = uuidSchema.safeParse(formData.get("projectId"));
  const categoryParsed = projectFileCategorySchema.safeParse(
    formData.get("category") || "deliverable",
  );
  const visibleToClient = formData.get("isVisibleToClient") === "on";
  const file = formData.get("file");

  if (!projectIdParsed.success) {
    return {
      success: false,
      message: "Project id is invalid.",
    };
  }

  if (!categoryParsed.success) {
    return {
      success: false,
      message: "File category is invalid.",
    };
  }

  if (!(file instanceof File) || file.size <= 0) {
    return {
      success: false,
      message: "Choose a file to upload.",
    };
  }

  const project = await getMutableProject(projectIdParsed.data);

  if (!project) {
    return {
      success: false,
      message: "Project not found.",
    };
  }

  const fileBytes = await file.arrayBuffer();
  const validation = validateProjectFileSelection({
    bytes: fileBytes,
    declaredMimeType: file.type,
    displayLabel:
      typeof formData.get("label") === "string"
        ? formData.get("label")?.toString()
        : null,
    maxUploadBytes: securityConfig.maxUploadBytes,
    originalFileName: file.name,
    sizeBytes: fileBytes.byteLength,
  });

  if (!validation.ok) {
    return {
      success: false,
      message: validation.message,
    };
  }

  const supabase = createSupabaseAdminClient();
  const storageReservation = await reserveWorkspaceStorageBytes({
    additionalBytes: fileBytes.byteLength,
    workspaceId,
  });

  if (!storageReservation.allowed) {
    return {
      success: false,
      message: `Workspace storage quota exceeded. ${formatProjectFileSize(
        securityConfig.workspaceQuotaBytes,
      )} total storage is allowed for each workspace.`,
    };
  }

  const storagePath = buildProjectFileStoragePath({
    extension: validation.value.extension,
    objectId: crypto.randomUUID(),
    projectId: projectIdParsed.data,
    workspaceId,
  });
  const checksumSha256 = await createProjectFileChecksum(fileBytes);

  const { error } = await supabase.storage
    .from(PROJECT_FILES_BUCKET)
    .upload(storagePath, fileBytes, {
      contentType: validation.value.validatedMimeType,
      upsert: false,
    });

  if (error) {
    await releaseWorkspaceStorageBytes({
      releasedBytes: fileBytes.byteLength,
      workspaceId,
    });

    return {
      success: false,
      message: "File could not be uploaded. Check Supabase Storage settings.",
    };
  }

  let createdFile:
    | {
        category: string;
        createdAt: Date;
        fileName: string;
        fileSize: number | null;
        fileType: string | null;
        id: string;
        isVisibleToClient: boolean;
        originalFileName: string;
      }
    | undefined;

  try {
    [createdFile] = await getDatabase()
      .insert(projectFiles)
      .values({
        workspaceId,
        projectId: projectIdParsed.data,
        uploadedBy: adminProfile.id,
        fileName: validation.value.displayFileName,
        originalFileName: validation.value.originalFileName,
        bucketName: PROJECT_FILES_BUCKET,
        storagePath,
        fileType: validation.value.validatedMimeType,
        fileSize: fileBytes.byteLength,
        fileExtension: validation.value.extension,
        checksumSha256,
        category: categoryParsed.data,
        isVisibleToClient: visibleToClient,
      })
      .returning({
        id: projectFiles.id,
        fileName: projectFiles.fileName,
        category: projectFiles.category,
        createdAt: projectFiles.createdAt,
        fileSize: projectFiles.fileSize,
        fileType: projectFiles.fileType,
        isVisibleToClient: projectFiles.isVisibleToClient,
        originalFileName: projectFiles.originalFileName,
      });
  } catch (dbError) {
    await releaseWorkspaceStorageBytes({
      releasedBytes: fileBytes.byteLength,
      workspaceId,
    });

    const cleanupOutcome = await removeProjectFileStorageObject({
      bucketName: PROJECT_FILES_BUCKET,
      projectId: projectIdParsed.data,
      reason: "upload_db_failed",
      storagePath,
      workspaceId,
    });

    if (!cleanupOutcome.deleted && !cleanupOutcome.cleanupQueued) {
      await queueProjectFileCleanupJob({
        bucketName: PROJECT_FILES_BUCKET,
        lastError:
          dbError instanceof Error
            ? dbError.message
            : "Database insert failed.",
        projectId: projectIdParsed.data,
        reason: "upload_db_failed",
        storagePath,
        workspaceId,
      });
    }

    return {
      success: false,
      message: "File metadata could not be saved. Upload was rolled back.",
    };
  }

  await notifyProjectFileAvailable({
    fileId: createdFile.id,
    workspaceId,
  });

  await logProjectActivity({
    projectId: projectIdParsed.data,
    actorId: adminProfile.id,
    actorName: getActorName(adminProfile),
    actorRole: "owner",
    type: "file_uploaded",
    message: `File uploaded: ${createdFile.fileName}.`,
    metadata: {
      fileId: createdFile.id,
      fileName: createdFile.fileName,
      category: createdFile.category,
      isVisibleToClient: visibleToClient,
    },
  });

  return {
    success: true,
    message: "File uploaded.",
    projectId: projectIdParsed.data,
    uploadedFile: {
      ...createdFile,
      createdAt: createdFile.createdAt.toISOString(),
      uploadedByName: getActorName(adminProfile),
      viewedAt: null,
    },
  };
}
