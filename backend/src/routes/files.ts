import { Router } from "express";
import { z } from "zod";
import * as c from "../controllers/files.js";
import { multipartUpload } from "../middleware/multipart.js";
import { requireMember } from "../middleware/membership.js";
import { validateInput } from "../validation/input.js";
import { fileIdSchema } from "../../../shared/src/schemas/operations.js";
import { AppError } from "../lib/app-error.js";
import type { RequestHandler } from "express";

const downloadInput: RequestHandler = (request, response, next) => {
  response.setHeader("Referrer-Policy", "no-referrer");
  const parsed = fileIdSchema.safeParse(request.params);
  if (!parsed.success) throw new AppError(404, "NOT_FOUND", "File not found.");
  response.locals.validatedInput = parsed.data;
  next();
};

export function fileRoutes() {
  const router = Router();
  router.get("/admin/files/:fileId/download", downloadInput, c.adminDownload);
  router.get("/client/files/:fileId/download", downloadInput, c.clientDownload);
  router.post(
    "/admin/projects/:projectId/files",
    requireMember("owner"),
    validateInput(z.object({ projectId: z.string().uuid() })),
    multipartUpload,
    c.uploadFile,
  );
  router.put(
    "/admin/files/:fileId/content",
    requireMember("owner"),
    validateInput(fileIdSchema),
    multipartUpload,
    c.replaceFile,
  );
  return router;
}
