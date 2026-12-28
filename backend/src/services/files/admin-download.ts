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

import { z } from "zod";

import { getDatabase } from "../../lib/service-context.js";
import { projectFiles, projects } from "../../../../src/db/schema.js";
import { getProjectFileSecurityConfig } from "../projects/file-security.server.js";
import { isManagedProjectFileStoragePath } from "../../../../shared/src/domain/features/projects/file-security.js";
import { createSupabaseAdminClient } from "../../lib/supabase.js";
import { getCurrentProfile } from "../auth/identity.js";

const fileDownloadParamsSchema = z.object({
  fileId: z.string().uuid(),
});

export async function getAdminFileDownload(fileId: string) {
  const profile = await getCurrentProfile();
  const securityConfig = getProjectFileSecurityConfig();

  if (!profile || profile.role !== "owner") {
    throw downloadError("Owner access required.", 403);
  }

  const workspaceId = profile.workspace_id;

  const parsed = fileDownloadParamsSchema.safeParse({ fileId });

  if (!parsed.success) {
    throw downloadError("File not found.", 404);
  }

  const [file] = await getDatabase()
    .select({
      projectId: projectFiles.projectId,
      fileName: projectFiles.fileName,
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
        eq(projects.workspaceId, workspaceId),
        isNull(projectFiles.deletedAt),
        ne(projects.status, "archived"),
        isNull(projects.archivedAt),
        isNull(projects.deletedAt),
      ),
    )
    .limit(1);

  if (!file) {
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
    throw downloadError("File download is temporarily unavailable.", 502);
  }

  return data.signedUrl;
}
