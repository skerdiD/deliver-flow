import busboy from "busboy";
import type { RequestHandler } from "express";
import { z } from "zod";
import { AppError } from "../lib/app-error.js";
import { getServiceContext } from "../lib/service-context.js";

export const multipartUpload: RequestHandler = async (
  request,
  response,
  next,
) => {
  const max = getServiceContext().env.PROJECT_FILE_MAX_UPLOAD_BYTES;
  const form = new FormData();
  await new Promise<void>((resolve, reject) => {
    let failure: AppError | undefined;
    let fileCount = 0;
    let total = 0;
    let parser: ReturnType<typeof busboy>;
    const fail = (message: string, status = 413) => {
      failure ??= new AppError(
        status,
        status === 413 ? "PAYLOAD_TOO_LARGE" : "INVALID_MULTIPART",
        message,
      );
    };
    try {
      parser = busboy({
        headers: request.headers,
        preservePath: true,
        limits: {
          fileSize: max,
          files: 1,
          fields: 5,
          fieldSize: 4096,
          parts: 6,
          headerPairs: 100,
        },
      });
    } catch {
      reject(
        new AppError(
          400,
          "INVALID_MULTIPART",
          "Request must contain a multipart file upload.",
        ),
      );
      return;
    }
    const countBytes = (chunk: Buffer) => {
      total += chunk.length;
      if (total > max + 65536) {
        fail("Request body is too large.");
        request.unpipe(parser);
        parser.destroy();
        request.resume();
      }
    };
    request.on("data", countBytes);
    request.once("aborted", () => parser.destroy(new Error("Upload aborted")));
    parser.on("file", (name, file, info) => {
      fileCount++;
      const chunks: Buffer[] = [];
      if (name !== "file") {
        fail("Choose a single file to upload.", 422);
        file.resume();
        return;
      }
      file.on("limit", () => fail("File is too large."));
      file.on("data", (chunk: Buffer) => {
        if (!failure) chunks.push(chunk);
      });
      file.on("error", () => fail("File upload could not be read.", 400));
      file.on("end", () => {
        if (!failure)
          form.set(
            "file",
            new File([new Uint8Array(Buffer.concat(chunks))], info.filename, {
              type: info.mimeType,
            }),
          );
      });
    });
    parser.on("field", (name, value, info) => {
      if (
        !new Set([
          "label",
          "category",
          "isVisibleToClient",
          "projectId",
          "fileId",
        ]).has(name) ||
        form.has(name) ||
        info.valueTruncated ||
        info.nameTruncated
      )
        fail("File metadata is invalid.", 422);
      else form.set(name, value);
    });
    parser.on("filesLimit", () => fail("Upload one file at a time."));
    parser.on("fieldsLimit", () => fail("File metadata is too large."));
    parser.on("partsLimit", () => fail("Upload one file at a time."));
    parser.on("error", () => fail("File upload could not be read.", 400));
    parser.on("close", () => {
      request.off("data", countBytes);
      if (failure) reject(failure);
      else if (fileCount !== 1 || !form.has("file"))
        reject(
          new AppError(422, "VALIDATION_FAILED", "Choose a file to upload."),
        );
      else resolve();
    });
    request.pipe(parser);
  });
  // Resource IDs always come from the route, including when form fields disagree.
  for (const [key, value] of Object.entries(request.params))
    form.set(key, z.string().uuid().parse(value));
  response.locals.upload = form;
  next();
};
