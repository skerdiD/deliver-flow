export type AdminClientInvite = {
  id: string;
  email: string;
  clientName: string;
  companyName: string;
  status: "pending" | "accepted" | "expired";
  expiresAt: string;
  acceptedAt: string | null;
  createdAt: string;
};
export type CreatedClientInvite = {
  inviteLink: string;
  emailSent: boolean;
  emailDeliveryError?: string;
};
