import {
  markAdminTaskCompleteSchema,
  updateAdminFeedbackStatusSchema,
  respondToFeedbackSchema,
  taskIdSchema,
  taskUpdateSchema,
  fileIdSchema,
  paymentIdSchema,
  paymentVoidSchema,
  feedbackIdSchema,
  approvalIdSchema,
  workspaceNameSchema,
  approvalCancelSchema,
  fileRenameSchema,
  approvalStatusSchema,
} from "../../../../../shared/src/schemas/operations.js";

import { and, eq, isNull, ne, sql } from "drizzle-orm";

import { getDatabase } from "../../../lib/service-context.js";
import {
  approvals,
  feedback,
  payments,
  projectFiles,
  projects,
  tasks,
  workspaces,
} from "../../../../../src/db/schema.js";
import {
  createProjectFileChecksum,
  getProjectFileSecurityConfig,
} from "../../projects/file-security.server.js";
import {
  buildProjectFileStoragePath,
  formatProjectFileSize,
  isManagedProjectFileStoragePath,
  validateProjectFileSelection,
} from "../../../../../shared/src/domain/features/projects/file-security.js";
import {
  releaseWorkspaceStorageBytes,
  removeProjectFileStorageObject,
  reserveWorkspaceStorageBytes,
  notifyProjectFileAvailable,
} from "../../projects/project-files.server.js";
import { createSupabaseAdminClient } from "../../../lib/supabase.js";
import { requireAdminWorkspace } from "../../auth/identity.js";
import { isDemoWorkspaceId } from "../../../lib/demo.js";

export type AdminOperationActionResult = {
  didMutate?: boolean;
  success: boolean;
  message: string;
};

function getDemoDestructiveActionResult(): AdminOperationActionResult {
  return {
    success: false,
    message: "Demo workspace data is protected and can be reset from the seed.",
  };
}

export async function updateWorkspaceNameAction(input: {
  name: string;
}): Promise<AdminOperationActionResult> {
  const parsed = workspaceNameSchema.safeParse(input);

  if (!parsed.success) {
    return {
      success: false,
      message: "Enter a valid workspace name.",
    };
  }

  const { workspaceId } = await requireAdminWorkspace();

  await getDatabase()
    .update(workspaces)
    .set({
      name: parsed.data.name,
      updatedAt: new Date(),
    })
    .where(eq(workspaces.id, workspaceId));

  return {
    success: true,
    message: "Workspace name updated.",
  };
}

export async function markAdminTaskCompleteAction(input: {
  taskId: string;
  projectId: string;
}): Promise<AdminOperationActionResult> {
  const { workspaceId } = await requireAdminWorkspace();

  const parsed = markAdminTaskCompleteSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      message: "Task request is invalid.",
    };
  }

  try {
    const [updatedTask] = await getDatabase()
      .update(tasks)
      .set({
        status: "completed",
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(tasks.id, parsed.data.taskId),
          eq(tasks.projectId, parsed.data.projectId),
          eq(tasks.workspaceId, workspaceId),
          isNull(tasks.deletedAt),
        ),
      )
      .returning({ id: tasks.id });

    if (!updatedTask) {
      return {
        success: false,
        message: "Task not found.",
      };
    }

    return {
      success: true,
      message: "Task completed.",
    };
  } catch {
    return {
      success: false,
      message: "Task could not be updated.",
    };
  }
}

export async function deleteTaskAction(input: {
  taskId: string;
}): Promise<AdminOperationActionResult> {
  const { workspaceId } = await requireAdminWorkspace();

  if (isDemoWorkspaceId(workspaceId)) {
    return getDemoDestructiveActionResult();
  }

  const parsed = taskIdSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      message: "Task request is invalid.",
    };
  }

  const deletedAt = new Date();
  const [deletedTask] = await getDatabase()
    .update(tasks)
    .set({
      deletedAt,
      updatedAt: deletedAt,
    })
    .where(
      and(
        eq(tasks.id, parsed.data.taskId),
        eq(tasks.workspaceId, workspaceId),
        isNull(tasks.deletedAt),
      ),
    )
    .returning({ id: tasks.id, projectId: tasks.projectId });

  if (!deletedTask) {
    return {
      success: false,
      message: "Task not found.",
    };
  }

  return {
    success: true,
    message: "Task deleted.",
  };
}

export async function updateTaskAction(input: {
  taskId: string;
  title: string;
  description: string;
  dueDate: string;
}): Promise<AdminOperationActionResult> {
  const { workspaceId } = await requireAdminWorkspace();

  const parsed = taskUpdateSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      message: "Task details are invalid.",
    };
  }

  const [task] = await getDatabase()
    .update(tasks)
    .set({
      title: parsed.data.title,
      description: parsed.data.description,
      dueDate: parsed.data.dueDate,
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(tasks.id, parsed.data.taskId),
        eq(tasks.workspaceId, workspaceId),
        isNull(tasks.deletedAt),
      ),
    )
    .returning({ id: tasks.id, projectId: tasks.projectId });

  if (!task) {
    return {
      success: false,
      message: "Task not found.",
    };
  }

  return {
    success: true,
    message: "Task updated.",
  };
}

export async function deleteFileAction(input: {
  fileId: string;
}): Promise<AdminOperationActionResult> {
  const { workspaceId } = await requireAdminWorkspace();

  if (isDemoWorkspaceId(workspaceId)) {
    return getDemoDestructiveActionResult();
  }

  const parsed = fileIdSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      message: "File request is invalid.",
    };
  }

  const [file] = await getDatabase()
    .select({
      fileSize: projectFiles.fileSize,
      id: projectFiles.id,
      projectId: projectFiles.projectId,
      bucketName: projectFiles.bucketName,
      storagePath: projectFiles.storagePath,
      workspaceId: projectFiles.workspaceId,
    })
    .from(projectFiles)
    .innerJoin(projects, eq(projectFiles.projectId, projects.id))
    .where(
      and(
        eq(projectFiles.id, parsed.data.fileId),
        eq(projectFiles.workspaceId, workspaceId),
        isNull(projectFiles.deletedAt),
        eq(projects.workspaceId, workspaceId),
        ne(projects.status, "archived"),
        isNull(projects.archivedAt),
        isNull(projects.deletedAt),
      ),
    )
    .limit(1);

  if (!file) {
    return {
      success: false,
      message: "File not found.",
    };
  }

  if (
    !isManagedProjectFileStoragePath({
      projectId: file.projectId,
      storagePath: file.storagePath,
      workspaceId: file.workspaceId,
    })
  ) {
    return {
      success: false,
      message: "File storage record is invalid.",
    };
  }

  const deletedAt = new Date();
  const deleted = await getDatabase().transaction(async (tx) => {
    const [removed] = await tx
      .update(projectFiles)
      .set({ deletedAt, updatedAt: deletedAt })
      .where(
        and(
          eq(projectFiles.id, file.id),
          eq(projectFiles.workspaceId, workspaceId),
          eq(projectFiles.storagePath, file.storagePath),
          isNull(projectFiles.deletedAt),
        ),
      )
      .returning({ fileSize: projectFiles.fileSize });
    if (!removed) return false;
    await tx
      .update(workspaces)
      .set({
        storageUsedBytes: sql`greatest(${workspaces.storageUsedBytes} - ${removed.fileSize ?? 0}, 0)`,
        updatedAt: deletedAt,
      })
      .where(eq(workspaces.id, workspaceId));
    return true;
  });
  if (!deleted) return { success: false, message: "File not found." };

  const cleanupOutcome = await removeProjectFileStorageObject({
    bucketName: file.bucketName,
    fileId: file.id,
    projectId: file.projectId,
    reason: "delete_failed",
    storagePath: file.storagePath,
    workspaceId,
  });

  return {
    didMutate: cleanupOutcome.cleanupQueued,
    success: !cleanupOutcome.cleanupQueued,
    message: cleanupOutcome.cleanupQueued
      ? "File removed from records. Storage cleanup was queued."
      : "File deleted.",
  };
}

export async function replaceFileAction(
  formData: FormData,
): Promise<AdminOperationActionResult> {
  const { profile, workspaceId } = await requireAdminWorkspace();
  const securityConfig = getProjectFileSecurityConfig();

  if (isDemoWorkspaceId(workspaceId)) {
    return getDemoDestructiveActionResult();
  }

  const parsed = fileIdSchema.safeParse({
    fileId: formData.get("fileId"),
  });

  if (!parsed.success) {
    return {
      success: false,
      message: "File request is invalid.",
    };
  }

  const nextFile = formData.get("file");

  if (!(nextFile instanceof File) || nextFile.size <= 0) {
    return {
      success: false,
      message: "Choose a replacement file.",
    };
  }

  const [existingFile] = await getDatabase()
    .select({
      bucketName: projectFiles.bucketName,
      fileName: projectFiles.fileName,
      fileSize: projectFiles.fileSize,
      id: projectFiles.id,
      projectId: projectFiles.projectId,
      storagePath: projectFiles.storagePath,
      workspaceId: projectFiles.workspaceId,
    })
    .from(projectFiles)
    .innerJoin(projects, eq(projectFiles.projectId, projects.id))
    .where(
      and(
        eq(projectFiles.id, parsed.data.fileId),
        eq(projectFiles.workspaceId, workspaceId),
        isNull(projectFiles.deletedAt),
        eq(projects.workspaceId, workspaceId),
        ne(projects.status, "archived"),
        isNull(projects.archivedAt),
        isNull(projects.deletedAt),
      ),
    )
    .limit(1);

  if (!existingFile) {
    return {
      success: false,
      message: "File not found.",
    };
  }

  if (
    !isManagedProjectFileStoragePath({
      projectId: existingFile.projectId,
      storagePath: existingFile.storagePath,
      workspaceId: existingFile.workspaceId,
    })
  ) {
    return {
      success: false,
      message: "File storage record is invalid.",
    };
  }

  const nextFileBytes = await nextFile.arrayBuffer();
  const validation = validateProjectFileSelection({
    bytes: nextFileBytes,
    declaredMimeType: nextFile.type,
    displayLabel:
      typeof formData.get("label") === "string"
        ? formData.get("label")?.toString()
        : existingFile.fileName,
    maxUploadBytes: securityConfig.maxUploadBytes,
    originalFileName: nextFile.name,
    sizeBytes: nextFileBytes.byteLength,
  });

  if (!validation.ok) {
    return {
      success: false,
      message: validation.message,
    };
  }

  const storageIncreaseBytes = Math.max(
    nextFileBytes.byteLength - (existingFile.fileSize ?? 0),
    0,
  );
  const storageDecreaseBytes = Math.max(
    (existingFile.fileSize ?? 0) - nextFileBytes.byteLength,
    0,
  );

  const supabase = createSupabaseAdminClient();
  const storageReservation = await reserveWorkspaceStorageBytes({
    additionalBytes: storageIncreaseBytes,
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

  const nextStoragePath = buildProjectFileStoragePath({
    extension: validation.value.extension,
    objectId: crypto.randomUUID(),
    projectId: existingFile.projectId,
    workspaceId,
  });
  const checksumSha256 = await createProjectFileChecksum(nextFileBytes);

  const uploadResult = await supabase.storage
    .from(existingFile.bucketName)
    .upload(nextStoragePath, nextFileBytes, {
      contentType: validation.value.validatedMimeType,
      upsert: false,
    });

  if (uploadResult.error) {
    await releaseWorkspaceStorageBytes({
      releasedBytes: storageIncreaseBytes,
      workspaceId,
    });

    return {
      success: false,
      message: "Replacement file could not be uploaded.",
    };
  }

  try {
    await getDatabase().transaction(async (tx) => {
      const [updatedFile] = await tx
        .update(projectFiles)
        .set({
          bucketName: existingFile.bucketName,
          checksumSha256,
          fileExtension: validation.value.extension,
          fileName: validation.value.displayFileName,
          fileSize: nextFileBytes.byteLength,
          fileType: validation.value.validatedMimeType,
          originalFileName: validation.value.originalFileName,
          storagePath: nextStoragePath,
          updatedAt: new Date(),
          uploadedBy: profile.id,
        })
        .where(
          and(
            eq(projectFiles.id, existingFile.id),
            eq(projectFiles.storagePath, existingFile.storagePath),
            eq(projectFiles.workspaceId, workspaceId),
            isNull(projectFiles.deletedAt),
          ),
        )
        .returning({
          id: projectFiles.id,
          projectId: projectFiles.projectId,
        });

      if (!updatedFile) {
        throw new Error("File record was not updated.");
      }

      if (storageDecreaseBytes > 0) {
        await tx
          .update(workspaces)
          .set({
            storageUsedBytes: sql`greatest(${workspaces.storageUsedBytes} - ${storageDecreaseBytes}, 0)`,
            updatedAt: new Date(),
          })
          .where(eq(workspaces.id, workspaceId));
      }
    });
  } catch {
    await releaseWorkspaceStorageBytes({
      releasedBytes: storageIncreaseBytes,
      workspaceId,
    });

    await removeProjectFileStorageObject({
      bucketName: existingFile.bucketName,
      fileId: existingFile.id,
      projectId: existingFile.projectId,
      reason: "upload_db_failed",
      storagePath: nextStoragePath,
      workspaceId,
    });

    return {
      success: false,
      message:
        "Replacement could not be saved. The existing file is still active.",
    };
  }

  await notifyProjectFileAvailable({ fileId: existingFile.id, workspaceId });

  const cleanupOutcome = await removeProjectFileStorageObject({
    bucketName: existingFile.bucketName,
    fileId: existingFile.id,
    projectId: existingFile.projectId,
    reason: "replacement_old_object",
    storagePath: existingFile.storagePath,
    workspaceId,
  });

  return {
    didMutate: cleanupOutcome.cleanupQueued,
    success: !cleanupOutcome.cleanupQueued,
    message: cleanupOutcome.cleanupQueued
      ? "File replaced. Cleanup of the previous storage object was queued."
      : "File replaced.",
  };
}

export async function renameFileAction(input: {
  fileId: string;
  fileName: string;
}): Promise<AdminOperationActionResult> {
  const { workspaceId } = await requireAdminWorkspace();

  const parsed = fileRenameSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      message: "File name is invalid.",
    };
  }

  const [file] = await getDatabase()
    .update(projectFiles)
    .set({
      fileName: parsed.data.fileName,
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(projectFiles.id, parsed.data.fileId),
        eq(projectFiles.workspaceId, workspaceId),
        isNull(projectFiles.deletedAt),
      ),
    )
    .returning({ id: projectFiles.id, projectId: projectFiles.projectId });

  if (!file) {
    return {
      success: false,
      message: "File not found.",
    };
  }

  return {
    success: true,
    message: "File renamed.",
  };
}

export async function voidPaymentAction(input: {
  paymentId: string;
  reason?: string;
}): Promise<AdminOperationActionResult> {
  const { workspaceId } = await requireAdminWorkspace();

  if (isDemoWorkspaceId(workspaceId)) {
    return getDemoDestructiveActionResult();
  }

  const parsed = paymentVoidSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      message: "Payment request is invalid.",
    };
  }

  const voidedAt = new Date();
  const [payment] = await getDatabase()
    .update(payments)
    .set({
      status: "void",
      voidedAt,
      voidReason: parsed.data.reason?.trim() || null,
      updatedAt: voidedAt,
    })
    .where(
      and(
        eq(payments.id, parsed.data.paymentId),
        eq(payments.workspaceId, workspaceId),
        isNull(payments.deletedAt),
      ),
    )
    .returning({ id: payments.id, projectId: payments.projectId });

  if (!payment) {
    return {
      success: false,
      message: "Payment not found.",
    };
  }

  return {
    success: true,
    message: "Payment voided.",
  };
}

export async function deletePaymentAction(input: {
  paymentId: string;
}): Promise<AdminOperationActionResult> {
  const { workspaceId } = await requireAdminWorkspace();

  if (isDemoWorkspaceId(workspaceId)) {
    return getDemoDestructiveActionResult();
  }

  const parsed = paymentIdSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      message: "Payment request is invalid.",
    };
  }

  const deletedAt = new Date();
  const [payment] = await getDatabase()
    .update(payments)
    .set({
      deletedAt,
      updatedAt: deletedAt,
    })
    .where(
      and(
        eq(payments.id, parsed.data.paymentId),
        eq(payments.workspaceId, workspaceId),
        isNull(payments.deletedAt),
      ),
    )
    .returning({ id: payments.id, projectId: payments.projectId });

  if (!payment) {
    return {
      success: false,
      message: "Payment not found.",
    };
  }

  return {
    success: true,
    message: "Payment deleted.",
  };
}

export async function updateAdminFeedbackStatusAction(input: {
  feedbackId: string;
  status: "reviewed" | "resolved";
}): Promise<AdminOperationActionResult> {
  const { workspaceId } = await requireAdminWorkspace();

  const parsed = updateAdminFeedbackStatusSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      message: "Feedback request is invalid.",
    };
  }

  try {
    const [updatedFeedback] = await getDatabase()
      .update(feedback)
      .set({
        status: parsed.data.status,
        resolvedAt: parsed.data.status === "resolved" ? new Date() : null,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(feedback.id, parsed.data.feedbackId),
          eq(feedback.workspaceId, workspaceId),
          isNull(feedback.deletedAt),
        ),
      )
      .returning({ id: feedback.id, projectId: feedback.projectId });

    if (!updatedFeedback) {
      return {
        success: false,
        message: "Feedback not found.",
      };
    }

    return {
      success: true,
      message: "Feedback status updated.",
    };
  } catch {
    return {
      success: false,
      message: "Feedback status could not be updated.",
    };
  }
}

export async function respondToFeedbackAction(input: {
  feedbackId: string;
  adminResponse: string;
}): Promise<AdminOperationActionResult> {
  const { workspaceId } = await requireAdminWorkspace();

  const parsed = respondToFeedbackSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      message: "Feedback response is invalid.",
    };
  }

  try {
    const [existingFeedback] = await getDatabase()
      .select({
        id: feedback.id,
        projectId: feedback.projectId,
        status: feedback.status,
      })
      .from(feedback)
      .where(
        and(
          eq(feedback.id, parsed.data.feedbackId),
          eq(feedback.workspaceId, workspaceId),
          isNull(feedback.deletedAt),
        ),
      )
      .limit(1);

    if (!existingFeedback) {
      return {
        success: false,
        message: "Feedback not found.",
      };
    }

    await getDatabase()
      .update(feedback)
      .set({
        adminResponse: parsed.data.adminResponse,
        status:
          existingFeedback.status === "resolved" ? "resolved" : "reviewed",
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(feedback.id, existingFeedback.id),
          eq(feedback.workspaceId, workspaceId),
        ),
      );

    return {
      success: true,
      message: "Feedback response saved.",
    };
  } catch {
    return {
      success: false,
      message: "Feedback response could not be saved.",
    };
  }
}

export async function archiveFeedbackAction(input: {
  feedbackId: string;
}): Promise<AdminOperationActionResult> {
  const { workspaceId } = await requireAdminWorkspace();

  if (isDemoWorkspaceId(workspaceId)) {
    return getDemoDestructiveActionResult();
  }

  const parsed = feedbackIdSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      message: "Feedback request is invalid.",
    };
  }

  const archivedAt = new Date();
  const [archivedFeedback] = await getDatabase()
    .update(feedback)
    .set({
      archivedAt,
      updatedAt: archivedAt,
    })
    .where(
      and(
        eq(feedback.id, parsed.data.feedbackId),
        eq(feedback.workspaceId, workspaceId),
        isNull(feedback.deletedAt),
      ),
    )
    .returning({ id: feedback.id, projectId: feedback.projectId });

  if (!archivedFeedback) {
    return {
      success: false,
      message: "Feedback not found.",
    };
  }

  return {
    success: true,
    message: "Feedback archived.",
  };
}

export async function resolveFeedbackAction(input: {
  feedbackId: string;
}): Promise<AdminOperationActionResult> {
  return updateAdminFeedbackStatusAction({
    feedbackId: input.feedbackId,
    status: "resolved",
  });
}

export async function deleteFeedbackAction(input: {
  feedbackId: string;
}): Promise<AdminOperationActionResult> {
  const { workspaceId } = await requireAdminWorkspace();

  if (isDemoWorkspaceId(workspaceId)) {
    return getDemoDestructiveActionResult();
  }

  const parsed = feedbackIdSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      message: "Feedback request is invalid.",
    };
  }

  const deletedAt = new Date();
  const [deletedFeedback] = await getDatabase()
    .update(feedback)
    .set({
      deletedAt,
      updatedAt: deletedAt,
    })
    .where(
      and(
        eq(feedback.id, parsed.data.feedbackId),
        eq(feedback.workspaceId, workspaceId),
        isNull(feedback.deletedAt),
      ),
    )
    .returning({ id: feedback.id, projectId: feedback.projectId });

  if (!deletedFeedback) {
    return {
      success: false,
      message: "Feedback not found.",
    };
  }

  return {
    success: true,
    message: "Feedback deleted.",
  };
}

export async function cancelApprovalAction(input: {
  approvalId: string;
  reason?: string;
}): Promise<AdminOperationActionResult> {
  const { workspaceId } = await requireAdminWorkspace();

  if (isDemoWorkspaceId(workspaceId)) {
    return getDemoDestructiveActionResult();
  }

  const parsed = approvalCancelSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      message: "Approval request is invalid.",
    };
  }

  const cancelledAt = new Date();
  const [approval] = await getDatabase()
    .update(approvals)
    .set({
      status: "cancelled",
      cancelReason: parsed.data.reason?.trim() || null,
      cancelledAt,
      updatedAt: cancelledAt,
    })
    .where(
      and(
        eq(approvals.id, parsed.data.approvalId),
        eq(approvals.workspaceId, workspaceId),
        isNull(approvals.deletedAt),
      ),
    )
    .returning({ id: approvals.id, projectId: approvals.projectId });

  if (!approval) {
    return {
      success: false,
      message: "Approval not found.",
    };
  }

  return {
    success: true,
    message: "Approval cancelled.",
  };
}

export async function updateApprovalStatusAction(input: {
  approvalId: string;
  status: "approved" | "changes_requested";
}): Promise<AdminOperationActionResult> {
  const { workspaceId } = await requireAdminWorkspace();

  const parsed = approvalStatusSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      message: "Approval request is invalid.",
    };
  }

  const respondedAt = new Date();
  const [approval] = await getDatabase()
    .update(approvals)
    .set({
      status: parsed.data.status,
      respondedAt,
      updatedAt: respondedAt,
    })
    .where(
      and(
        eq(approvals.id, parsed.data.approvalId),
        eq(approvals.workspaceId, workspaceId),
        isNull(approvals.deletedAt),
      ),
    )
    .returning({ id: approvals.id, projectId: approvals.projectId });

  if (!approval) {
    return {
      success: false,
      message: "Approval not found.",
    };
  }

  return {
    success: true,
    message:
      parsed.data.status === "approved"
        ? "Approval marked approved."
        : "Approval marked as changes requested.",
  };
}

export async function approveApprovalAction(input: {
  approvalId: string;
}): Promise<AdminOperationActionResult> {
  return updateApprovalStatusAction({
    approvalId: input.approvalId,
    status: "approved",
  });
}

export async function rejectApprovalAction(input: {
  approvalId: string;
}): Promise<AdminOperationActionResult> {
  return updateApprovalStatusAction({
    approvalId: input.approvalId,
    status: "changes_requested",
  });
}

export async function deleteApprovalAction(input: {
  approvalId: string;
}): Promise<AdminOperationActionResult> {
  const { workspaceId } = await requireAdminWorkspace();

  if (isDemoWorkspaceId(workspaceId)) {
    return getDemoDestructiveActionResult();
  }

  const parsed = approvalIdSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      message: "Approval request is invalid.",
    };
  }

  const deletedAt = new Date();
  const [approval] = await getDatabase()
    .update(approvals)
    .set({
      deletedAt,
      updatedAt: deletedAt,
    })
    .where(
      and(
        eq(approvals.id, parsed.data.approvalId),
        eq(approvals.workspaceId, workspaceId),
        isNull(approvals.deletedAt),
      ),
    )
    .returning({ id: approvals.id, projectId: approvals.projectId });

  if (!approval) {
    return {
      success: false,
      message: "Approval not found.",
    };
  }

  return {
    success: true,
    message: "Approval deleted.",
  };
}
