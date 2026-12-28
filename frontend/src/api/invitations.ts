import * as r from "@deliverflow/shared/schemas/responses";
import { read } from "./query";
export const getInvitePreview = (token: string, signal?: AbortSignal) =>
  read(
    `/invitations/${encodeURIComponent(token)}`,
    r.InvitePreviewSchema,
    signal,
  );
