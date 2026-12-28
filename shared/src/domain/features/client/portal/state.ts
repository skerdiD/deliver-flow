import type { Profile } from "../../../types/database.js";
import type { ClientPortalProject, ClientPaymentStatus } from "./types.js";
export type ClientPortalState = {
  profile: Profile;
  projects: ClientPortalProject[];
};
export type ClientProjectSwitcherProject = {
  id: string;
  name: string;
  status: ClientPortalProject["status"];
  deadline: string | null;
  paymentStatus: ClientPaymentStatus;
};
export type ClientProjectSearchParams = {
  [key: string]: string | string[] | undefined;
};
export type ClientProjectSelection = {
  projects: ClientProjectSwitcherProject[];
  requestedProjectId: string | null;
  selectedProjectId: string | null;
  didFallback: boolean;
};
