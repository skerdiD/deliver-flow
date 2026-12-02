import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  acceptWithPassword: vi.fn(),
  acceptSignedIn: vi.fn(),
  signIn: vi.fn(),
  revalidatePath: vi.fn(),
  redirect: vi.fn(),
}));

vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock("next/navigation", () => ({ redirect: mocks.redirect }));
vi.mock("@/features/invitations/invite-data", () => ({
  acceptClientInviteWithPassword: mocks.acceptWithPassword,
  acceptClientInvite: mocks.acceptSignedIn,
}));
vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: async () => ({
    auth: { signInWithPassword: mocks.signIn },
  }),
}));

import {
  acceptInviteAction,
  acceptSignedInInviteAction,
} from "@/features/invitations/actions";

const initialState = { success: false, message: "" };
const email = "invited@deliverflow.test";
const password = "Strongpassword123!";
function inviteForm(confirmPassword = password) {
  const form = new FormData();
  form.set("token", "a".repeat(32));
  form.set("password", password);
  form.set("confirmPassword", confirmPassword);
  return form;
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.acceptWithPassword.mockResolvedValue({
    success: true,
    email,
    message: "Account ready.",
  });
  mocks.acceptSignedIn.mockResolvedValue({
    success: true,
    email,
    message: "Invite accepted.",
  });
  mocks.signIn.mockResolvedValue({ error: null });
  mocks.redirect.mockImplementation(() => {
    throw new Error("NEXT_REDIRECT");
  });
});

describe("invitation completion actions", () => {
  it("authenticates the new client before invalidation and redirects from the server", async () => {
    await expect(
      acceptInviteAction(initialState, inviteForm()),
    ).rejects.toThrow("NEXT_REDIRECT");
    expect(mocks.signIn).toHaveBeenCalledWith({ email, password });
    expect(mocks.signIn.mock.invocationCallOrder[0]).toBeLessThan(
      mocks.revalidatePath.mock.invocationCallOrder[0],
    );
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/admin/clients");
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/client/overview");
    expect(mocks.redirect).toHaveBeenCalledWith("/client/overview");
  });

  it("does not authenticate or redirect when invitation acceptance fails", async () => {
    const failure = { success: false, message: "This invite has expired." };
    mocks.acceptWithPassword.mockResolvedValue(failure);
    expect(await acceptInviteAction(initialState, inviteForm())).toEqual(
      failure,
    );
    expect(mocks.signIn).not.toHaveBeenCalled();
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
    expect(mocks.redirect).not.toHaveBeenCalled();
  });

  it("retains the ready-account login fallback if automatic sign-in fails", async () => {
    mocks.signIn.mockResolvedValue({
      error: new Error("Auth temporarily unavailable"),
    });
    expect(await acceptInviteAction(initialState, inviteForm())).toMatchObject({
      success: true,
      email,
      message:
        "Your account is ready. Sign in with the password you just created.",
    });
    // The current invite card must remain mounted to render its login fallback.
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
    expect(mocks.redirect).not.toHaveBeenCalled();
    expect(mocks.acceptWithPassword).toHaveBeenCalledTimes(1);
  });

  it("rejects mismatched passwords before calling Auth or invitation services", async () => {
    expect(
      await acceptInviteAction(initialState, inviteForm("DifferentPassword1")),
    ).toMatchObject({ success: false });
    expect(mocks.acceptWithPassword).not.toHaveBeenCalled();
    expect(mocks.signIn).not.toHaveBeenCalled();
  });

  it("redirects signed-in clients after persisted invitation acceptance", async () => {
    await expect(
      acceptSignedInInviteAction(initialState, inviteForm()),
    ).rejects.toThrow("NEXT_REDIRECT");
    expect(mocks.redirect).toHaveBeenCalledWith("/client/overview");
    expect(mocks.signIn).not.toHaveBeenCalled();
  });

  it("keeps signed-in invitation failures on the current page", async () => {
    const failure = {
      success: false,
      message: "This invite belongs to a different email address.",
    };
    mocks.acceptSignedIn.mockResolvedValue(failure);
    expect(
      await acceptSignedInInviteAction(initialState, inviteForm()),
    ).toEqual(failure);
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
    expect(mocks.redirect).not.toHaveBeenCalled();
  });
});
