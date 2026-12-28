import { mutate } from "@/api/mutations";
import type { AdminNoteRecord } from "@/features/admin/notes/types";
export type AdminNotesActionResult = {
  success: boolean;
  message: string;
  note?: AdminNoteRecord;
  noteId?: string;
};

export async function createAdminNoteAction(input: {
  content: string;
}): Promise<AdminNotesActionResult> {
  return mutate(`/admin/notes`, "POST", input);
}

export async function deleteAdminNoteAction(input: {
  noteId: string;
}): Promise<AdminNotesActionResult> {
  return mutate(
    `/admin/notes/${encodeURIComponent(input.noteId)}`,
    "DELETE",
    input,
  );
}
