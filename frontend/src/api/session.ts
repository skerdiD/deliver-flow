import { sessionSchema } from "@deliverflow/shared/schemas/auth";
import { api } from "./client";
import { queryClient, updateQueryIdentity } from "@/lib/query-client";
export const sessionQuery = {
  queryKey: ["session"] as const,
  staleTime: 5_000,
  queryFn: async ({ signal }: { signal: AbortSignal }) => {
    const session = sessionSchema.parse(await api("/auth/session", { signal }));
    return session;
  },
};
export async function getSession(force = false) {
  if (force)
    await queryClient.invalidateQueries({
      queryKey: ["session"],
      refetchType: "none",
    });
  const session = await queryClient.fetchQuery(sessionQuery);
  updateQueryIdentity(session.authenticated ? session.profile.id : null);
  queryClient.setQueryData(["session"], session);
  return session;
}
