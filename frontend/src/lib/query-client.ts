import { QueryClient } from "@tanstack/react-query";
export function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: { staleTime: 30000, retry: false },
      mutations: { retry: false },
    },
  });
}
export const queryClient = createQueryClient();

let currentIdentity: string | null = null;
export function updateQueryIdentity(
  identity: string | null,
  client = queryClient,
) {
  if (identity !== currentIdentity || identity === null) {
    void client.cancelQueries();
    client.clear();
  }
  currentIdentity = identity;
}
