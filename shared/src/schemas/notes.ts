import { z } from "zod";
export const createAdminNoteSchema = z.object({
  content: z
    .string()
    .trim()
    .min(1, "Write a note first.")
    .max(4000, "Keep notes under 4000 characters."),
});
export const deleteAdminNoteSchema = z.object({
  noteId: z.string().uuid("Note id is invalid."),
});
