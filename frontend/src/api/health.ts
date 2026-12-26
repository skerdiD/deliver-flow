import { healthSchema } from "@deliverflow/shared";
import { api } from "./client";
export async function getHealth(signal?: AbortSignal) {
  return healthSchema.parse(await api<unknown>("/health", { signal }));
}
