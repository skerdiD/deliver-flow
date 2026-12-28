import { AppError } from "../../lib/app-error.js";
function downloadError(message: string, status: number) {
  return new AppError(
    status,
    status === 404
      ? "NOT_FOUND"
      : status === 401
        ? "AUTH_REQUIRED"
        : status === 403
          ? "ROLE_FORBIDDEN"
          : "DOWNLOAD_UNAVAILABLE",
    message,
  );
}
import { and, eq, isNull, ne } from "drizzle-orm";

import * as Sentry from "@sentry/node";
import { z } from "zod";

import { getDatabase } from "../../lib/service-context.js";
import {
  clients,
  projectAssignments,
  projectFiles,
  projects,
} from "../../../../src/db/schema.js";
import { getFileDownloadAccessDecision } from "./access-policy.js";
import { getProjectFileSecurityConfig } from "../projects/file-security.server.js";
import { isManagedProjectFileStoragePath } from "../../../../shared/src/domain/features/projects/file-security.js";
import { recordClientViewEvent } from "../projects/activity.js";
import { createSupabaseAdminClient } from "../../lib/supabase.js";
import { getCurrentProfile } from "../auth/identity.js";

const fileDownloadParamsSchema = z.object({
  fileId: z.string().uuid(),
});

export async function getClientFileDownload(fileId: string) {
  const profile = await getCurrentProfile();
  const securityConfig = getProjectFileSecurityConfig();

  if (!profile) {
    const decision = getFileDownloadAccessDecision({
      isAuthenticated: false,
      fileIdIsValid: false,
      fileIsAuthorized: false,
    });

    if (decision.type === "deny") {
      throw downloadError(decision.message, decision.status);
    }

    throw downloadError("Authentication required.", 401);
  }

  const roleDecision = getFileDownloadAccessDecision({
    isAuthenticated: true,
    role: profile.role,
    fileIdIsValid: true,
    fileIsAuthorized: true,
  });

  if (roleDecision.type === "deny") {
    throw downloadError(roleDecision.message, roleDecision.status);
  }

  const parsed = fileDownloadParamsSchema.safeParse({ fileId });

  if (!parsed.success) {
    const fileIdDecision = getFileDownloadAccessDecision({
      isAuthenticated: true,
      role: profile.role,
      fileIdIsValid: false,
      fileIsAuthorized: true,
    });

    if (fileIdDecision.type === "deny") {
      throw downloadError(fileIdDecision.message, fileIdDecision.status);
    }

    throw downloadError("File not found.", 404);
  }

  const [file] = await getDatabase()
    .select({
      id: projectFiles.id,
      projectId: projectFiles.projectId,
      clientId: clients.id,
      fileName: projectFiles.fileName,
      bucketName: projectFiles.bucketName,
      storagePath: projectFiles.storagePath,
      workspaceId: projectFiles.workspaceId,
    })
    .from(projectFiles)
    .innerJoin(projects, eq(projectFiles.projectId, projects.id))
    .innerJoin(
      projectAssignments,
      eq(projectAssignments.projectId, projects.id),
    )
    .innerJoin(clients, eq(projectAssignments.clientId, clients.id))
    .where(
      and(
        eq(projectFiles.id, parsed.data.fileId),
        eq(projectFiles.isVisibleToClient, true),
        isNull(projectFiles.deletedAt),
        ne(projects.status, "archived"),
        eq(projectFiles.workspaceId, profile.workspace_id),
        eq(projects.workspaceId, profile.workspace_id),
        eq(projectAssignments.workspaceId, profile.workspace_id),
        eq(clients.workspaceId, profile.workspace_id),
        isNull(projects.archivedAt),
        isNull(projects.deletedAt),
        eq(clients.profileId, profile.id),
        eq(clients.status, "active"),
        isNull(clients.archivedAt),
        isNull(clients.deletedAt),
      ),
    )
    .limit(1);

  if (!file) {
    const fileDecision = getFileDownloadAccessDecision({
      isAuthenticated: true,
      role: profile.role,
      fileIdIsValid: true,
      fileIsAuthorized: false,
    });

    if (fileDecision.type === "deny") {
      throw downloadError(fileDecision.message, fileDecision.status);
    }

    throw downloadError("File not found.", 404);
  }

  if (
    !isManagedProjectFileStoragePath({
      projectId: file.projectId,
      storagePath: file.storagePath,
      workspaceId: file.workspaceId,
    })
  ) {
    throw downloadError("File not found.", 404);
  }

  const supabase = createSupabaseAdminClient();
  const { data, error } = await supabase.storage
    .from(file.bucketName)
    .createSignedUrl(
      file.storagePath,
      securityConfig.signedUrlExpiresInSeconds,
      {
        download: file.fileName,
      },
    );

  if (error || !data?.signedUrl) {
    Sentry.captureException(error ?? new Error("Signed URL missing"), {
      tags: {
        feature: "client-file-download",
        operation: "create-signed-url",
      },
      extra: {
        bucketName: file.bucketName,
        fileType: file.fileName.split(".").pop() ?? "unknown",
      },
    });

    throw downloadError("File download is temporarily unavailable.", 502);
  }

  await recordClientViewEvent({
    workspaceId: profile.workspace_id,
    projectId: file.projectId,
    clientId: file.clientId,
    userId: profile.id,
    actorName: profile.full_name?.trim() || profile.email,
    targetType: "file",
    targetId: file.id,
    message: `Client viewed deliverable: ${file.fileName}.`,
    metadata: {
      fileName: file.fileName,
    },
  });

  return data.signedUrl;
}
