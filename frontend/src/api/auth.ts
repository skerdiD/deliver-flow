import { queryClient, updateQueryIdentity } from "@/lib/query-client";
import type {
  LoginValues,
  SignupValues,
} from "@deliverflow/shared/domain/features/auth/auth-validation";
import { authenticatedSessionSchema } from "@deliverflow/shared/schemas/auth";
import { useMutation } from "@tanstack/react-query";
import { api } from "./client";
import { getSession } from "./queries";

export function broadcastIdentity() {
  localStorage.setItem("deliverflow:identity", crypto.randomUUID());
}
export async function login(values: LoginValues) {
  const result = authenticatedSessionSchema.parse(
    await api("/auth/login", { method: "POST", body: values }),
  );
  updateQueryIdentity(result.profile.id);
  queryClient.setQueryData(["session"], result);
  broadcastIdentity();
  return result;
}
export function useLoginMutation() {
  return useMutation({ mutationFn: login });
}
export async function signup(values: SignupValues) {
  const result = await api<{
    success: true;
    email: string;
    message: string;
    redirectTo: string;
  }>("/auth/signup", { method: "POST", body: values });
  await getSession(true);
  broadcastIdentity();
  return result;
}
export function useSignupMutation() {
  return useMutation({ mutationFn: signup });
}
export async function demoLogin(role: string) {
  const result = authenticatedSessionSchema.parse(
    await api("/auth/demo", { method: "POST", body: { role } }),
  );
  updateQueryIdentity(result.profile.id);
  queryClient.setQueryData(["session"], result);
  broadcastIdentity();
  return result;
}
export async function logout() {
  await api("/auth/logout", { method: "POST" });
  updateQueryIdentity(null);
  broadcastIdentity();
}
