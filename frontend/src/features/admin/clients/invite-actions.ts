import { mutate } from "@/api/mutations";
import type { CreatedClientInvite } from "./invite-data";
import type { InviteClientValues } from "./invite-validation";
export type InviteClientActionResult = {
  success: boolean;
  message: string;
  invite?: CreatedClientInvite;
  fieldErrors?: Partial<Record<keyof InviteClientValues, string>>;
};
export async function inviteClientAction(
  values: InviteClientValues,
): Promise<InviteClientActionResult> {
  return mutate("/admin/invitations", "POST", values);
}
