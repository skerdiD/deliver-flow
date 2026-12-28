import { mutate } from "@/api/mutations";
import type { ClientFormValues } from "@/features/admin/clients/client-validation";
export type ClientActionResult = {
  success: boolean;
  message: string;
  clientId?: string;
  fieldErrors?: Partial<Record<keyof ClientFormValues, string>>;
};

export async function createClientAction(
  values: ClientFormValues,
): Promise<ClientActionResult> {
  return mutate(`/admin/clients`, "POST", values);
}

export async function updateClientAction(
  id: string,
  values: ClientFormValues,
): Promise<ClientActionResult> {
  return mutate(`/admin/clients/${encodeURIComponent(id)}`, "PATCH", values);
}

export async function archiveClientAction(
  id: string,
): Promise<ClientActionResult> {
  return mutate(`/admin/clients/${encodeURIComponent(id)}/archive`, "POST", {});
}

export async function deleteClientAction(
  id: string,
): Promise<ClientActionResult> {
  return mutate(`/admin/clients/${encodeURIComponent(id)}`, "DELETE", {});
}
