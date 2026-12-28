import { AppError } from "../../../lib/app-error.js";

import { createClientInvite, type CreatedClientInvite } from "./invite-data.js";
import {
  inviteClientSchema,
  type InviteClientValues,
} from "../../../../../shared/src/domain/features/admin/clients/invite-validation.js";
import { requireOwnerRole } from "../../auth/identity.js";

export type InviteClientActionResult = {
  success: boolean;
  message: string;
  invite?: CreatedClientInvite;
  fieldErrors?: Partial<Record<keyof InviteClientValues, string>>;
};

export async function inviteClientAction(
  values: InviteClientValues,
): Promise<InviteClientActionResult> {
  const adminProfile = await requireOwnerRole();
  const parsed = inviteClientSchema.safeParse(values);

  if (!parsed.success) {
    const fieldErrors = parsed.error.flatten().fieldErrors;

    return {
      success: false,
      message: "Please check the invite fields.",
      fieldErrors: {
        email: fieldErrors.email?.[0],
        name: fieldErrors.name?.[0],
        company: fieldErrors.company?.[0],
        expiresInDays: fieldErrors.expiresInDays?.[0],
      },
    };
  }

  try {
    const invite = await createClientInvite(parsed.data, adminProfile);

    return {
      success: true,
      message: invite.emailSent
        ? "Invite sent."
        : "Invite created. Copy the secure link and send it to the client.",
      invite,
    };
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new AppError(500, "INVITE_FAILED", "Invite could not be created.");
  }
}
