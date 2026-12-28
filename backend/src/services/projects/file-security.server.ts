import { getServiceContext } from "../../lib/service-context.js";

import { createHash } from "node:crypto";

import {
  PROJECT_FILE_ACCEPT_ATTRIBUTE,
  PROJECT_FILE_ALLOWED_TYPE_LABELS,
  PROJECT_FILE_MAX_FILES_PER_UPLOAD,
} from "../../../../shared/src/domain/features/projects/file-security.js";

export type ProjectFileSecurityConfig = {
  maxFilesPerUpload: number;
  maxUploadBytes: number;
  signedUrlExpiresInSeconds: number;
  workspaceQuotaBytes: number;
};

export function getProjectFileSecurityConfig(): ProjectFileSecurityConfig {
  const { env } = getServiceContext();
  return {
    maxFilesPerUpload: PROJECT_FILE_MAX_FILES_PER_UPLOAD,
    maxUploadBytes: env.PROJECT_FILE_MAX_UPLOAD_BYTES,
    signedUrlExpiresInSeconds: env.PROJECT_FILE_SIGNED_URL_TTL_SECONDS,
    workspaceQuotaBytes: env.PROJECT_FILE_WORKSPACE_QUOTA_BYTES,
  };
}

export function getProjectFileClientPolicy() {
  const config = getProjectFileSecurityConfig();

  return {
    accept: PROJECT_FILE_ACCEPT_ATTRIBUTE,
    allowedTypeLabels: PROJECT_FILE_ALLOWED_TYPE_LABELS,
    maxUploadBytes: config.maxUploadBytes,
    maxUploadLabel: `${Math.round(config.maxUploadBytes / (1024 * 1024))} MB`,
  };
}

export async function createProjectFileChecksum(bytes: ArrayBuffer) {
  return createHash("sha256").update(Buffer.from(bytes)).digest("hex");
}
