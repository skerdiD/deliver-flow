import { and, desc, eq } from "drizzle-orm";

import { getDatabase } from "../../../lib/service-context.js";
import { adminNotes } from "../../../../../src/db/schema.js";
import { requireAdminWorkspace } from "../../auth/identity.js";

import type { AdminNoteRecord } from "../../../../../shared/src/domain/features/admin/notes/types.js";

function toIsoString(value: Date | string) {
  if (value instanceof Date) {
    return value.toISOString();
  }

  return new Date(value).toISOString();
}

function toAdminNoteRecord(row: {
  id: string;
  content: string;
  createdAt: Date | string;
  updatedAt: Date | string;
}): AdminNoteRecord {
  return {
    id: row.id,
    content: row.content,
    createdAt: toIsoString(row.createdAt),
    updatedAt: toIsoString(row.updatedAt),
  };
}

export async function getAdminNotes() {
  const { profile, workspaceId } = await requireAdminWorkspace();

  const rows = await getDatabase()
    .select({
      id: adminNotes.id,
      content: adminNotes.content,
      createdAt: adminNotes.createdAt,
      updatedAt: adminNotes.updatedAt,
    })
    .from(adminNotes)
    .where(
      and(
        eq(adminNotes.createdBy, profile.id),
        eq(adminNotes.workspaceId, workspaceId),
      ),
    )
    .orderBy(desc(adminNotes.createdAt));

  return rows.map(toAdminNoteRecord);
}

export { toAdminNoteRecord };
