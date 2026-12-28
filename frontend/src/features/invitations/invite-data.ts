export type InvitePreview =
  | { status: "invalid" }
  | { status: "expired"; email: string }
  | { status: "accepted"; email: string }
  | {
      status: "pending";
      email: string;
      expiresAt: string;
      authenticatedEmail: string | null;
      emailMatches: boolean;
    };
export type AcceptInviteResult = {
  success: boolean;
  message: string;
  email?: string;
};
