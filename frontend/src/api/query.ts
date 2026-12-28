import { z } from "zod";
import { api } from "./client";
import { queryClient } from "@/lib/query-client";
import { QueryObserver } from "@tanstack/react-query";
export function featureQuery<T>(path: string, schema: z.ZodType<T>) {
  return {
    queryKey: ["private", path] as const,
    queryFn: async ({ signal }: { signal: AbortSignal }) =>
      schema.parse(await api(path, { signal })),
  };
}
export async function read<T>(
  path: string,
  schema: z.ZodType<T>,
  signal?: AbortSignal,
) {
  const options = featureQuery(path, schema);
  if (!signal) return queryClient.fetchQuery(options);
  signal.throwIfAborted();
  // Each loader owns an observer, while the transport belongs to Query. An
  // abandoned loader only cancels the shared request when no consumer remains.
  const observer = new QueryObserver(queryClient, options);
  const unsubscribe = observer.subscribe(() => {});
  let onAbort = () => {};
  const aborted = new Promise<T>((_resolve, reject) => {
    onAbort = () => {
      unsubscribe();
      reject(signal.reason);
    };
    signal.addEventListener("abort", onAbort, { once: true });
  });
  try {
    return await Promise.race([queryClient.fetchQuery(options), aborted]);
  } finally {
    signal.removeEventListener("abort", onAbort);
    unsubscribe();
  }
}
