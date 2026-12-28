import type {
  ClientPaymentStatus,
  ClientPortalProject,
} from "@/features/client/portal/types";
import type { Profile } from "@/types/database";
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
