export type Identity = {
  userId: string;
  workspaceId: string;
  role: "owner" | "client";
};
