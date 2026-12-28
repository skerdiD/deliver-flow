import { broadcastIdentity } from "@/api/auth";
import { api, ApiError } from "@/api/client";
import { getSession } from "@/api/queries";
import { navigateTo } from "@/routes/navigation";
import { acceptInviteSchema, acceptSignedInInviteSchema } from "./validation";

export type AcceptInviteActionState = {
  success: boolean;
  message: string;
  email?: string;
  fieldErrors?: { password?: string; confirmPassword?: string };
};
async function accept(
  path: string,
  body: unknown,
): Promise<AcceptInviteActionState> {
  try {
    const result = await api<AcceptInviteActionState & { redirectTo: string }>(
      path,
      { method: "POST", body },
    );
    await getSession(true);
    broadcastIdentity();
    await navigateTo(result.redirectTo);
    return result;
  } catch (error) {
    if (!(error instanceof ApiError)) throw error;
    return { success: false, message: error.message };
  }
}
export async function acceptInviteAction(
  _state: AcceptInviteActionState,
  formData: FormData,
): Promise<AcceptInviteActionState> {
  const parsed = acceptInviteSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    const fields = parsed.error.flatten().fieldErrors;
    return {
      success: false,
      message: "Please check the account setup fields.",
      fieldErrors: {
        password: fields.password?.[0],
        confirmPassword: fields.confirmPassword?.[0],
      },
    };
  }
  return accept(
    `/invitations/${encodeURIComponent(parsed.data.token)}/register`,
    parsed.data,
  );
}
export async function acceptSignedInInviteAction(
  _state: AcceptInviteActionState,
  formData: FormData,
): Promise<AcceptInviteActionState> {
  const parsed = acceptSignedInInviteSchema.safeParse(
    Object.fromEntries(formData),
  );
  if (!parsed.success)
    return { success: false, message: "Invite link is invalid." };
  return accept(
    `/invitations/${encodeURIComponent(parsed.data.token)}/accept`,
    parsed.data,
  );
}
