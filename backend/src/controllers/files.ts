import type { Request, Response } from "express";
import { getAdminFileDownload } from "../services/files/admin-download.js";
import { getClientFileDownload } from "../services/files/client-download.js";
import { uploadProjectFileAction } from "../services/admin/projects/mutations.js";
import { replaceFileAction } from "../services/admin/operations/mutations.js";
import { mutationResult } from "../lib/mutation-result.js";
import { AppError } from "../lib/app-error.js";
import { readInput } from "../validation/input.js";
import { fileIdSchema } from "../../../shared/src/schemas/operations.js";

function upload(response: Response) {
  const form = response.locals.upload;
  if (!form)
    throw new AppError(400, "INVALID_MULTIPART", "Choose a file to upload.");
  return form;
}
export async function uploadFile(_request: Request, response: Response) {
  response
    .status(201)
    .json(
      mutationResult(
        await uploadProjectFileAction(
          { success: false, message: "" },
          upload(response),
        ),
      ),
    );
}
export async function replaceFile(_request: Request, response: Response) {
  response.json(mutationResult(await replaceFileAction(upload(response))));
}
export async function adminDownload(_request: Request, response: Response) {
  response.setHeader("Referrer-Policy", "no-referrer");
  response.redirect(
    302,
    await getAdminFileDownload(readInput(response, fileIdSchema).fileId),
  );
}
export async function clientDownload(_request: Request, response: Response) {
  response.setHeader("Referrer-Policy", "no-referrer");
  response.redirect(
    302,
    await getClientFileDownload(readInput(response, fileIdSchema).fileId),
  );
}
