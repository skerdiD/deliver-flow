import {
  createAdminNoteSchema,
  deleteAdminNoteSchema,
} from "../../../../../shared/src/schemas/notes.js";

import { and, eq } from "drizzle-orm";

import { getDatabase } from "../../../lib/service-context.js";
import { adminNotes } from "../../../../../src/db/schema.js";
import { requireAdminWorkspace } from "../../auth/identity.js";

import { toAdminNoteRecord } from "./notes-data.js";
import type { AdminNoteRecord } from "../../../../../shared/src/domain/features/admin/notes/types.js";

export type AdminNotesActionResult = {
  success: boolean;
  message: string;
  note?: AdminNoteRecord;
  noteId?: string;
};

export async function createAdminNoteAction(input: {
  content: string;
}): Promise<AdminNotesActionResult> {
  const { profile, workspaceId } = await requireAdminWorkspace();

  const parsed = createAdminNoteSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      message: parsed.error.issues[0]?.message ?? "Note content is invalid.",
    };
  }

  try {
    const [note] = await getDatabase()
      .insert(adminNotes)
      .values({
        workspaceId,
        content: parsed.data.content,
        createdBy: profile.id,
      })
      .returning({
        id: adminNotes.id,
        content: adminNotes.content,
        createdAt: adminNotes.createdAt,
        updatedAt: adminNotes.updatedAt,
      });

    if (!note) {
      return {
        success: false,
        message: "Note could not be saved.",
      };
    }

    return {
      success: true,
      message: "Note saved.",
      note: toAdminNoteRecord(note),
    };
  } catch {
    return {
      success: false,
      message: "Note could not be saved.",
    };
  }
}

export async function deleteAdminNoteAction(input: {
  noteId: string;
}): Promise<AdminNotesActionResult> {
  const { profile, workspaceId } = await requireAdminWorkspace();

  const parsed = deleteAdminNoteSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      message: "Note request is invalid.",
    };
  }

  try {
    const [deletedNote] = await getDatabase()
      .delete(adminNotes)
      .where(
        and(
          eq(adminNotes.id, parsed.data.noteId),
          eq(adminNotes.createdBy, profile.id),
          eq(adminNotes.workspaceId, workspaceId),
        ),
      )
      .returning({ id: adminNotes.id });

    if (!deletedNote) {
      return {
        success: false,
        message: "Note not found.",
      };
    }

    return {
      success: true,
      message: "Note deleted.",
      noteId: deletedNote.id,
    };
  } catch {
    return {
      success: false,
      message: "Note could not be deleted.",
    };
  }
}
